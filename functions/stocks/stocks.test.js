const test = require("node:test");
const assert = require("node:assert/strict");

// Stands in for the database, Gmail and Yahoo.
const stored = new Map();
let emails = [];
let logins = [];
let gmailError;
let yahoo;

const snapshot = (path) => ({ id: path.split("/").at(-1), data: () => stored.get(path) });
const db = {
  doc: (path) => ({
    get: async () => snapshot(path),
    set: async (data) => {
      // The real database refuses these too.
      assert.ok(!/undefined/.test(JSON.stringify(data, (_, v) => (v === undefined ? "undefined" : v))), path);
      stored.set(path, structuredClone(data));
    },
  }),
  collection: (name) => ({
    get: async () => ({ docs: [...stored.keys()].filter((key) => key.startsWith(`${name}/`)).map(snapshot) }),
  }),
};
const requireAdmin = (request) => {
  if (request.auth?.uid !== "admin") throw new Error("permission-denied");
};
const replace = (name, exports) => {
  const filename = require.resolve(name);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
};
replace("../admin", { db, requireAdmin });
replace("nodemailer", {
  createTransport: ({ auth }) => ({
    sendMail: async (message) => {
      logins.push(auth);
      if (gmailError) throw Object.assign(new Error("refused"), { code: gmailError });
      emails.push(message);
    },
  }),
});
const { isCheckTime, formatPrice, growwLink, slotOf, zoneOf } = require("./rules.mjs");
const { fetchPrices } = require("./yahoo");
const { watchStocks } = require("./watch");
const { findStocks, refreshStockPrices, saveStockEmail } = require("./index");

const asAdmin = (data) => ({ auth: { uid: "admin" }, data });
const seconds = (moment) => Date.parse(`${moment}:00+05:30`) / 1000;
/** Yahoo's answer for a stock with one price. */
const spark = (price, moment, previousClose = 1250) => ({ timestamp: [seconds(moment)], close: [price], previousClose });
const TCS = { symbol: "TCS.NS", name: "Tata Consultancy Services Limited", exchange: "NSE", low: 1150, high: 1200, note: "" };

function setUp(t, stocks = { tcs: TCS }) {
  stored.clear();
  emails = [];
  logins = [];
  gmailError = undefined;
  yahoo = () => ({});
  for (const [id, stock] of Object.entries(stocks)) stored.set(`stocks/${id}`, stock);
  stored.set("secrets/mail", { address: "me@example.com", password: "abcdefghijklmnop" });
  stored.set("stockWatch/email", { address: "me@example.com", error: null });
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const answer = yahoo(new URL(url), options);
    if (typeof answer === "number") return new Response("Too Many Requests", { status: answer });
    return Response.json(answer);
  });
  t.mock.timers.enable({ apis: ["Date"] });
  /** A check at a time in India, when TCS has this price. */
  return (moment, price, at = moment) => {
    if (price !== undefined) yahoo = () => ({ "TCS.NS": spark(price, at) });
    t.mock.timers.setTime(Date.parse(`${moment}:00+05:30`));
    return watchStocks(moment);
  };
}
const subjects = () => emails.map(({ subject }) => subject);

test("checks only while the market is open", () => {
  const open = ["2026-12-28T09:20", "2026-12-28T15:30", "2026-12-28T15:45", "2027-01-01T12:00"];
  const closed = ["2026-12-28T09:15", "2026-12-28T15:50", "2026-12-26T12:00", "2026-12-27T12:00"];
  assert.deepEqual(open.filter(isCheckTime), open);
  assert.deepEqual(closed.filter(isCheckTime), []);
  assert.deepEqual(["10:00", "10:14", "10:15", "10:59"].map((t) => slotOf(`2026-12-28T${t}`).slice(11)), ["10:00", "10:00", "10:15", "10:45"]);
});

test("checks every 15 minutes, and makes up for a check that didn't happen", async (t) => {
  const check = setUp(t);
  const checks = [];
  yahoo = () => {
    checks.push(new Date(Date.now() + 330 * 60_000).toISOString().slice(11, 16));
    return {};
  };
  /** The clock strikes every 5 minutes. */
  const strikes = Array.from({ length: 90 }, (_, i) => new Date(Date.UTC(2026, 11, 28, 9, i * 5)).toISOString().slice(0, 16));
  for (const moment of strikes) await check(moment);
  assert.equal(checks.length, 27);
  assert.deepEqual([...checks.slice(0, 4), ...checks.slice(-2)], ["09:20", "09:30", "09:45", "10:00", "15:30", "15:45"]);
  checks.length = 0;
  for (const time of ["10:00", "10:05", "10:21", "10:25", "10:30"]) await check(`2026-12-29T${time}`);
  assert.deepEqual(checks, ["10:00", "10:21", "10:30"]);
});

test("both ends belong to the range, and the lower one can be left out", () => {
  const zones = (range) => [1200.05, 1200, 1150, 1149.95].map((price) => zoneOf(price, range)).join(" ");
  assert.equal(zones({ low: 1150, high: 1200 }), "above inside inside below");
  assert.equal(zones({ low: null, high: 1200 }), "above inside inside inside");
  assert.deepEqual([1200, 2467.05, 123456.5].map(formatPrice), ["₹1,200", "₹2,467.05", "₹1,23,456.50"]);
  assert.equal(growwLink("M&M.NS"), "https://groww.in/search?q=M%26M");
});

test("emails once when a stock comes into its range", async (t) => {
  const check = setUp(t, { tcs: { ...TCS, note: "Results on 12 Jan" } });
  await check("2026-12-28T10:00", 1230);
  assert.equal(emails.length, 0);
  await check("2026-12-28T10:15", 1199.5);
  await check("2026-12-28T10:30", 1190);
  await check("2026-12-29T10:00", 1180);
  assert.deepEqual(subjects(), ["TCS is in your buying range: ₹1,199.50"]);
  assert.deepEqual([emails[0].to, emails[0].from.address], ["me@example.com", "me@example.com"]);
  assert.equal(
    emails[0].text,
    [
      "TCS is in your buying range: ₹1,199.50",
      "Tata Consultancy Services Limited (NSE)",
      "Your range: ₹1,150 to ₹1,200",
      "Your note: Results on 12 Jan",
      "Open in Groww: https://groww.in/search?q=TCS",
      "",
      "Prices come from Yahoo Finance and can be late or wrong, so check the price in Groww before you buy.",
      "All your stocks: https://sonitmehrotra.com/admin/stocks",
    ].join("\n")
  );
});

test("emails again when it comes back, but at most once a day", async (t) => {
  const check = setUp(t);
  await check("2026-12-28T10:00", 1199);
  await check("2026-12-28T10:15", 1201);
  await check("2026-12-28T10:30", 1199);
  assert.equal(emails.length, 1);
  await check("2026-12-28T10:45", 1201);
  await check("2026-12-29T10:00", 1210);
  await check("2026-12-29T10:15", 1200);
  assert.equal(emails.length, 2);
});

test("tells when a price falls right through the range, not when it slides out of it", async (t) => {
  const check = setUp(t);
  await check("2026-12-28T15:30", 1230);
  await check("2026-12-29T09:20", 1100);
  assert.deepEqual(subjects(), ["TCS fell below your buying range: ₹1,100"]);
  await check("2026-12-30T10:00", 1160); // Back up into the range.
  await check("2026-12-31T10:00", 1140); // Out at the bottom.
  assert.equal(emails.length, 2);
  // Already below when it is added: nothing to tell yet.
  stored.set("stocks/tcs", { ...TCS, low: 1500, high: 1600 });
  await check("2026-12-31T10:15", 1140);
  assert.equal(emails.length, 2);
});

test("a new range counts from the next check, a new note changes nothing", async (t) => {
  const check = setUp(t);
  await check("2026-12-28T10:00", 1199);
  stored.set("stocks/tcs", { ...TCS, note: "New" });
  await check("2026-12-28T10:15", 1199);
  assert.equal(emails.length, 1);
  stored.set("stocks/tcs", { ...TCS, low: null, high: 1250 });
  await check("2026-12-28T10:30", 1199);
  await check("2026-12-28T10:45", 1199);
  assert.equal(emails.length, 2);
  assert.match(emails[1].text, /Your range: ₹1,250 or less/);
});

test("an old price sets nothing off, such as on a holiday or before the first trade", async (t) => {
  const check = setUp(t);
  await check("2026-12-28T15:30", 1230);
  await check("2026-12-29T09:20", 1190, "2026-12-28T15:29");
  assert.equal(emails.length, 0);
  await check("2026-12-29T09:30", 1190);
  assert.equal(emails.length, 1);
});

test("several stocks at once make one email", async (t) => {
  const check = setUp(t, { tcs: TCS, infy: { ...TCS, symbol: "INFY.NS", name: "Infosys Limited" } });
  yahoo = () => ({ "TCS.NS": spark(1190, "2026-12-28T10:00"), "INFY.NS": spark(1160, "2026-12-28T10:00") });
  await check("2026-12-28T10:00");
  assert.deepEqual(subjects(), ["2 stocks to look at: TCS, INFY"]);
  assert.match(emails[0].text, /TCS is in your buying range: ₹1,190[\s\S]+INFY is in your buying range: ₹1,160/);
});

test("an email that fails is sent at the next check, a refused password waits for an hour", async (t) => {
  const check = setUp(t);
  await check("2026-12-28T10:00", 1230);
  gmailError = "ETIMEDOUT";
  await check("2026-12-28T10:15", 1199);
  assert.match(stored.get("stockWatch/email").error, /couldn't be reached/);
  gmailError = undefined;
  await check("2026-12-28T10:30", 1198);
  assert.deepEqual(subjects(), ["TCS is in your buying range: ₹1,198"]);
  assert.equal(stored.get("stockWatch/email").error, null);

  await check("2026-12-29T10:00", 1230);
  gmailError = "EAUTH";
  logins = [];
  await check("2026-12-29T10:15", 1199);
  await check("2026-12-29T10:30", 1199);
  await check("2026-12-29T11:00", 1199);
  assert.equal(logins.length, 1);
  assert.match(stored.get("stockWatch/email").error, /Make a new one/);
  gmailError = undefined;
  await check("2026-12-29T11:15", 1199);
  assert.equal(emails.length, 2);
});

test("without an email connected, the alert waits until there is one", async (t) => {
  const check = setUp(t);
  stored.delete("secrets/mail");
  await check("2026-12-28T10:00", 1199);
  stored.set("secrets/mail", { address: "me@example.com", password: "abcdefghijklmnop" });
  await check("2026-12-28T10:15", 1199);
  assert.equal(emails.length, 1);
});

test("warns once when prices stay away for an hour, and keeps the last price", async (t) => {
  const check = setUp(t);
  await check("2026-12-28T10:00", 1230);
  yahoo = () => 429;
  for (const time of ["10:15", "10:30", "10:45"]) await check(`2026-12-28T${time}`);
  assert.equal(emails.length, 0);
  for (const time of ["11:00", "11:15", "11:30", "13:00"]) await check(`2026-12-28T${time}`);
  assert.deepEqual(subjects(), ["No price for TCS for about an hour"]);
  assert.match(stored.get("stockWatch/prices").error, /didn't send any prices/);
  assert.equal(stored.get("stockWatch/prices").prices.tcs.price, 1230);
  assert.equal(stored.get("stockWatch/prices").prices.tcs.missing, true);
  // Still knows that it was above the range before.
  await check("2026-12-28T14:00", 1100);
  assert.equal(subjects()[1], "TCS fell below your buying range: ₹1,100");
  assert.equal(stored.get("stockWatch/prices").error, null);
});

test("one stock Yahoo doesn't know leaves the others alone", async (t) => {
  const check = setUp(t, { tcs: TCS, old: { ...TCS, symbol: "ZOMATO.NS" } });
  await check("2026-12-28T10:00", 1190);
  assert.deepEqual(subjects(), ["TCS is in your buying range: ₹1,190"]);
  assert.deepEqual(stored.get("stockWatch/prices").prices.old, { missing: true });
});

test("asks for at most 20 stocks at once, and skips times without a trade", async (t) => {
  setUp(t);
  const asked = [];
  yahoo = (url, { headers }) => {
    const symbols = url.searchParams.get("symbols").split(",");
    asked.push(symbols.length);
    assert.equal(headers["User-Agent"], "stock-alerts/1.0");
    const times = [seconds("2026-12-28T10:00"), seconds("2026-12-28T10:15")];
    return Object.fromEntries(symbols.map((s) => [s, { timestamp: times, close: [99.994999, null], previousClose: 98 }]));
  };
  const prices = await fetchPrices(Array.from({ length: 45 }, (_, i) => `S${i}.NS`));
  assert.deepEqual(asked, [20, 20, 5]);
  assert.equal(prices.size, 45);
  assert.deepEqual(prices.get("S0.NS"), { price: 99.99, previousClose: 98, at: "2026-12-28T10:00" });
});

test("the search shows Indian stocks only, and finds symbols Yahoo's search overlooks", async (t) => {
  setUp(t);
  const quote = (symbol, exchange, quoteType = "EQUITY") => ({ symbol, exchange, quoteType, longname: symbol });
  yahoo = (url) => {
    if (url.pathname.includes("search")) {
      if (url.searchParams.get("q") !== "tcs") return { quotes: [quote("MP", "NYQ")] };
      return { quotes: [quote("TCS.NS", "NSI"), quote("TCS.TO", "TOR"), quote("X", "NSI", "INDEX"), quote("TCS.BO", "BSE")] };
    }
    if (url.pathname.includes("chart")) {
      if (!url.pathname.endsWith("/M%26M.NS")) return 404;
      return { chart: { result: [{ meta: { symbol: "M&M.NS", exchangeName: "NSI", longName: "Mahindra & Mahindra Limited" } }] } };
    }
    return Object.fromEntries(url.searchParams.get("symbols").split(",").map((s) => [s, spark(100, "2026-12-28T10:00")]));
  };
  const find = async (text) => (await findStocks.run(asAdmin({ text }))).stocks.map(({ symbol, exchange }) => `${symbol} ${exchange}`);
  assert.deepEqual(await find("tcs"), ["TCS.NS NSE", "TCS.BO BSE"]);
  assert.deepEqual(await find("M&M"), ["M&M.NS NSE"]);
  assert.deepEqual(await find("no such company"), []);
  assert.deepEqual(await find("  "), []);
  yahoo = () => 429;
  assert.match((await findStocks.run(asAdmin({ text: "tcs" }))).error, /didn't answer/);
});

test("refreshing updates the prices, but sends no email and doesn't use up the alert", async (t) => {
  const check = setUp(t);
  t.mock.timers.setTime(Date.parse("2026-12-28T20:00:00+05:30"));
  yahoo = () => ({ "TCS.NS": spark(1190, "2026-12-28T15:29") });
  assert.deepEqual(await refreshStockPrices.run(asAdmin()), { error: null });
  assert.equal(stored.get("stockWatch/prices").prices.tcs.price, 1190);
  assert.equal(emails.length, 0);
  await check("2026-12-29T09:20", 1190);
  assert.equal(emails.length, 1);
});

test("an email is kept only if a first one could be sent", async (t) => {
  setUp(t);
  stored.delete("secrets/mail");
  const connect = (address, password) => saveStockEmail.run(asAdmin({ address, password }));
  assert.match((await connect("me@example.com", "my real password")).error, /16 letters/);
  assert.match((await connect("me@example.com, you@example.com", "abcd efgh ijkl mnop")).error, /not an email/);
  assert.equal(logins.length, 0);
  gmailError = "EAUTH";
  assert.match((await connect("me@example.com", "abcd efgh ijkl mnop")).error, /didn't accept/);
  assert.equal(stored.has("secrets/mail"), false);
  gmailError = undefined;
  assert.deepEqual(await connect(" me@example.com ", "abcd efgh ijkl mnop"), { error: null });
  assert.deepEqual(logins.at(-1), { user: "me@example.com", pass: "abcdefghijklmnop" });
  assert.deepEqual(stored.get("stockWatch/email"), { address: "me@example.com", error: null });
});

test("the buttons work for the admin only", async (t) => {
  setUp(t);
  for (const button of [findStocks, refreshStockPrices, saveStockEmail]) {
    await assert.rejects(async () => button.run({ data: {} }), /permission-denied/);
    await assert.rejects(async () => button.run({ auth: { uid: "visitor" }, data: {} }), /permission-denied/);
  }
});
