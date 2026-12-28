/**
 * Stock prices from Yahoo Finance. Free and without an account, but not an official service, so
 * it can change or refuse at any time. To use another source, replace the two functions
 * exported here.
 */
const { clock } = require("../shared.mjs");
const { tickerOf } = require("./rules.mjs");

const HOST = "https://query1.finance.yahoo.com";
const EXCHANGES = { NSI: "NSE", BSE: "BSE" };
/** Yahoo refuses more in one request. */
const MOST_AT_ONCE = 20;

/** Returns undefined when Yahoo knows nothing about what was asked. */
async function ask(path, query) {
  const response = await fetch(`${HOST}${path}?${new URLSearchParams(query)}`, {
    headers: { "User-Agent": "stock-alerts/1.0" },
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`Yahoo answered ${response.status}`);
  return response.json();
}

/**
 * The latest prices, by symbol. A symbol Yahoo has no price for is left out.
 * @param {string[]} symbols
 * @returns {Promise<Map<string, { price: number, previousClose: number | null, at: string }>>}
 */
async function fetchPrices(symbols) {
  const unique = [...new Set(symbols)];
  const groups = [];
  for (let i = 0; i < unique.length; i += MOST_AT_ONCE) groups.push(unique.slice(i, i + MOST_AT_ONCE));
  const answers = await Promise.all(
    groups.map((group) => ask("/v8/finance/spark", { symbols: group.join(","), range: "1d", interval: "5m" }))
  );
  const prices = new Map();
  for (const [symbol, { timestamp, close, previousClose }] of answers.flatMap((a) => Object.entries(a ?? {}))) {
    // The times without a trade are empty.
    const last = close?.findLastIndex((price) => price > 0) ?? -1;
    if (last < 0) continue;
    prices.set(symbol, {
      price: Math.round(close[last] * 100) / 100,
      previousClose: previousClose ?? null,
      at: clock(new Date(timestamp[last] * 1000)),
    });
  }
  return prices;
}

/** Yahoo's search overlooks some symbols, such as M&M. */
async function findBySymbol(ticker) {
  if (!/^[a-z0-9&-]{1,20}$/i.test(ticker)) return [];
  const answers = await Promise.all(
    [".NS", ".BO"].map((ending) =>
      ask(`/v8/finance/chart/${encodeURIComponent(ticker.toUpperCase() + ending)}`, { range: "1d", interval: "1d" })
    )
  );
  return answers
    .flatMap((answer) => answer?.chart?.result ?? [])
    .map(({ meta }) => ({ symbol: meta.symbol, exchange: meta.exchangeName, longname: meta.longName, shortname: meta.shortName }));
}

/** Stocks and ETFs on the NSE and the BSE that match a name or a symbol. */
async function findStocks(text) {
  const answer = await ask("/v1/finance/search", { q: text, region: "IN", quotesCount: "20", newsCount: "0" });
  const isIndian = ({ exchange, quoteType }) => exchange in EXCHANGES && ["EQUITY", "ETF"].includes(quoteType);
  let found = (answer?.quotes ?? []).filter(isIndian);
  if (!found.length) found = (await findBySymbol(text)).filter(({ exchange }) => exchange in EXCHANGES);
  if (!found.length) return [];
  const prices = await fetchPrices(found.map(({ symbol }) => symbol));
  return found
    .filter(({ symbol }) => prices.has(symbol))
    .map(({ symbol, longname, shortname, exchange }) => ({
      symbol,
      name: longname || shortname || tickerOf(symbol),
      exchange: EXCHANGES[exchange],
      price: prices.get(symbol).price,
    }));
}

module.exports = { fetchPrices, findStocks };
