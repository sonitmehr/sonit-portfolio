/** Checks the prices, and emails the admin when a stock comes into its buying range. */
const { db } = require("../admin");
const { dayOf } = require("../shared.mjs");
const { formatPrice, formatRange, growwLink, isCheckTime, slotOf, tickerOf, zoneOf } = require("./rules.mjs");
const { fetchPrices } = require("./yahoo");
const { sendEmail } = require("./mail");

const pricesDoc = db.doc("stockWatch/prices"); // Shown to the admin.
const alertsDoc = db.doc("stockWatch/alerts"); // The last check, and what was emailed, so nothing is emailed twice.

/** About an hour of checks. A shorter gap is not worth an email. */
const MISSES_BEFORE_WARNING = 4;
const PAGE = "https://sonitmehrotra.com/admin/stocks";

const readStocks = async () =>
  (await db.collection("stocks").get()).docs.map((doc) => ({ ...doc.data(), id: doc.id }));

/** Saves the latest prices for the page. A stock without a new price keeps its last one. */
async function updatePrices(stocks, now) {
  let latest = new Map();
  let error = null;
  try {
    if (stocks.length) latest = await fetchPrices(stocks.map(({ symbol }) => symbol));
  } catch (err) {
    console.error("[stocks] Prices:", err.message);
    error = "Yahoo Finance didn't send any prices.";
  }
  const before = (await pricesDoc.get()).data()?.prices ?? {};
  const prices = {};
  for (const { id, symbol } of stocks) {
    prices[id] = latest.has(symbol) ? { ...latest.get(symbol), missing: false } : { ...before[id], missing: true };
  }
  await pricesDoc.set({ checkedAt: now, error, prices });
  return { prices, error };
}

/**
 * What a new price means for a stock.
 * @returns {{ next: object, news?: "inside" | "below" | "missing" }} `next` is what to remember.
 */
function judge({ low, high }, { price, at, missing }, before, today) {
  if (missing) {
    const misses = (before.misses ?? 0) + 1;
    const news = misses >= MISSES_BEFORE_WARNING && !before.warned ? "missing" : undefined;
    return { next: { ...before, misses, warned: Boolean(before.warned || news) }, news };
  }
  // On a holiday, Yahoo repeats the last price of the day before.
  if (dayOf(at) !== today) return { next: { ...before, misses: 0, warned: false } };

  const zone = zoneOf(price, { low, high });
  // A changed range starts afresh.
  const { zone: was, emailedOn = null } = before.low === low && before.high === high ? before : {};
  const cameIn = zone === "inside" && was !== "inside";
  // Between two checks, or overnight, a price can fall right through the range.
  const fellThrough = zone === "below" && was === "above";
  // Once a day is enough for a price that goes in and out all the time.
  const news = (cameIn || fellThrough) && emailedOn !== today ? zone : undefined;
  return { next: { low, high, zone, emailedOn: news ? today : emailedOn, misses: 0, warned: false }, news };
}

const HEADLINES = {
  inside: (ticker, price) => `${ticker} is in your buying range: ${formatPrice(price)}`,
  below: (ticker, price) => `${ticker} fell below your buying range: ${formatPrice(price)}`,
  missing: (ticker) => `No price for ${ticker} for about an hour`,
};

function writeEmail(items) {
  const parts = items.map(({ stock, price, news }) => {
    const ticker = tickerOf(stock.symbol);
    const headline = HEADLINES[news](ticker, price);
    const lines = [headline, `${stock.name} (${stock.exchange})`, `Your range: ${formatRange(stock)}`];
    if (stock.note) lines.push(`Your note: ${stock.note}`);
    if (news === "missing") {
      lines.push("You get no alerts for it until its price is back. If its symbol has changed, add it again.");
    } else {
      lines.push(`Open in Groww: ${growwLink(stock.symbol)}`);
    }
    return { ticker, headline, text: lines.join("\n") };
  });
  const tickers = parts.map(({ ticker }) => ticker).join(", ");
  return {
    subject: parts.length === 1 ? parts[0].headline : `${parts.length} stocks to look at: ${tickers}`,
    text: [
      ...parts.map(({ text }) => text),
      `Prices come from Yahoo Finance and can be late or wrong, so check the price in Groww before you buy.\nAll your stocks: ${PAGE}`,
    ].join("\n\n"),
  };
}

/**
 * Checks all stocks once every 15 minutes while the market is open. The clock calls this more
 * often, so a check that didn't happen is made up for a few minutes later.
 */
async function watchStocks(now) {
  if (!isCheckTime(now)) return;
  const { checkedAt = "", stocks: before = {} } = (await alertsDoc.get()).data() ?? {};
  if (checkedAt >= slotOf(now)) return;
  const stocks = await readStocks();
  if (!stocks.length) return;

  const { prices } = await updatePrices(stocks, now);
  const next = {};
  const items = [];
  for (const stock of stocks) {
    const verdict = judge(stock, prices[stock.id], before[stock.id] ?? {}, dayOf(now));
    next[stock.id] = verdict.next;
    if (verdict.news) items.push({ stock, price: prices[stock.id].price, news: verdict.news });
  }

  if (items.length) {
    try {
      await sendEmail(writeEmail(items), now);
    } catch (err) {
      console.error("[stocks] Email:", err.message);
      // As if these hadn't been looked at, so the next check tries again.
      for (const { stock } of items) next[stock.id] = before[stock.id] ?? {};
    }
  }
  await alertsDoc.set({ checkedAt: now, stocks: next });
}

/** For the page's button. Sends no emails. */
const refreshPrices = async (now) => updatePrices(await readStocks(), now);

module.exports = { refreshPrices, watchStocks };
