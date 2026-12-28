// @ts-check
/**
 * When stocks are checked, and where a price stands. The website and the cloud functions both
 * use this file, so the page and the emails always agree. Moments are written as in shared.mjs.
 */
import { dayOf, timeOf, weekdayOf } from "../shared.mjs";

/**
 * @typedef {object} Range The prices at which the admin wants to buy.
 * @property {number | null} low Empty when any price up to `high` is fine.
 * @property {number} high
 */

/**
 * @typedef {Range & { id: string, symbol: string, name: string, exchange: string, note: string }} Stock
 *   The symbol is Yahoo's, such as "TCS.NS" for the NSE and "TCS.BO" for the BSE.
 */

export const CHECK_MINUTES = 15;

/**
 * The market is open from 9:15 to 15:30. At 9:15 there may be no price of the day yet, and the
 * last ones settle a little after the end.
 */
const FIRST_CHECK = "09:20";
const LAST_CHECK = "15:45";

/** @param {string} now */
export function isCheckTime(now) {
  const weekday = weekdayOf(dayOf(now));
  const time = timeOf(now);
  return weekday >= 1 && weekday <= 5 && time >= FIRST_CHECK && time <= LAST_CHECK;
}

/** The start of the quarter of an hour that a moment is in. Each one gets one check. @param {string} now */
export function slotOf(now) {
  const minutes = Math.floor(Number(now.slice(14)) / CHECK_MINUTES) * CHECK_MINUTES;
  return now.slice(0, 14) + String(minutes).padStart(2, "0");
}

/** @param {number} price @param {Range} range */
export function zoneOf(price, { low, high }) {
  if (price > high) return "above";
  return low !== null && price < low ? "below" : "inside";
}

/** "₹1,23,456" or "₹2,467.05" @param {number} price */
export const formatPrice = (price) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(price);

/** @param {Range} range */
export const formatRange = ({ low, high }) =>
  low === null ? `${formatPrice(high)} or less` : `${formatPrice(low)} to ${formatPrice(high)}`;

/** The symbol as Indian apps show it: "TCS". @param {string} symbol */
export const tickerOf = (symbol) => symbol.replace(/\.(NS|BO)$/, "");

/** Groww's page for a stock has a name that can't be guessed, but its search lists the stock first. @param {string} symbol */
export const growwLink = (symbol) => `https://groww.in/search?q=${encodeURIComponent(tickerOf(symbol))}`;
