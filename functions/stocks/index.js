/**
 * Cloud functions for Admin > Stocks. The check itself is watch.js, run by the clock in
 * routines.js.
 *
 *   findStocks          Looks up stocks by name or symbol.
 *   refreshStockPrices  Gets the latest prices now, for the admin's button.
 *   saveStockEmail      Connects the Gmail address that the alerts go to.
 */
const { onCall } = require("firebase-functions/v2/https");
const { requireAdmin } = require("../admin");
const { clock } = require("../shared.mjs");
const { connectEmail } = require("./mail");
const { refreshPrices } = require("./watch");
const { findStocks } = require("./yahoo");

const CALLABLE = { memory: "512MiB", timeoutSeconds: 60 };

exports.findStocks = onCall(CALLABLE, async (request) => {
  requireAdmin(request);
  const text = String(request.data?.text ?? "").trim().slice(0, 60);
  if (!text) return { stocks: [] };
  try {
    return { stocks: await findStocks(text) };
  } catch (err) {
    console.error("[stocks] Search:", err.message);
    return { error: "Yahoo Finance didn't answer. Please try again in a moment." };
  }
});

exports.refreshStockPrices = onCall(CALLABLE, async (request) => {
  requireAdmin(request);
  const { error } = await refreshPrices(clock());
  return { error };
});

exports.saveStockEmail = onCall(CALLABLE, async (request) => {
  requireAdmin(request);
  const address = String(request.data?.address ?? "").trim();
  // Google shows it in four groups.
  const password = String(request.data?.password ?? "").replace(/\s/g, "");
  if (!/^[^\s@<>,]+@[^\s@<>,]+$/.test(address)) return { error: "This is not an email address." };
  if (!/^[a-z]{16}$/i.test(password)) return { error: "An app password has 16 letters." };
  return { error: await connectEmail({ address, password }) };
});
