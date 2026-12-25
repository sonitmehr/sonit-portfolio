// Sums shared by the spending view and the budget.
import { categoryKind, type CategoryId } from './categories';
import type { OnlineTransaction } from './types';

/** Money out minus money in, for one group of transactions. */
export const netOut = (txns: OnlineTransaction[]) =>
  txns.reduce((s, t) => s + (t.direction === 'debit' ? t.amount : -t.amount), 0);

export function groupBy<K>(txns: OnlineTransaction[], key: (t: OnlineTransaction) => K) {
  const map = new Map<K, OnlineTransaction[]>();
  for (const t of txns) {
    const list = map.get(key(t));
    if (list) list.push(t);
    else map.set(key(t), [t]);
  }
  return map;
}

/** Net spending of each spending category that has transactions. */
export function spendByCategory(txns: OnlineTransaction[]) {
  const spent = new Map<CategoryId, number>();
  for (const [category, list] of groupBy(txns, (t) => t.category)) {
    if (categoryKind(category) === 'spend') spent.set(category, netOut(list));
  }
  return spent;
}

/** "2026-11-30" → "2026-11" */
export const monthOf = (date: string) => date.slice(0, 7);

export function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/** Months that have transactions, newest first. */
export const monthsOf = (txns: OnlineTransaction[]) =>
  [...new Set(txns.map((t) => monthOf(t.date)))].sort().reverse();

/**
 * The newest finished month. Bank statements for the running month have not
 * arrived yet, so it would look nearly empty.
 */
export const defaultMonth = (months: string[]) =>
  months.find((m) => m < currentMonth()) ?? months[0] ?? null;
