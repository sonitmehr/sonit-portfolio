/** What someone owns and owes, and how it adds up. All amounts are in rupees. */
import { wholeMoney } from '../../../ExpenseTracker/format';

export type Kind = 'investment' | 'thing' | 'loan';

export const KINDS: { kind: Kind; label: string; title: string; example: string }[] = [
  {
    kind: 'investment',
    label: 'Investment',
    title: 'Investments',
    example: 'Index fund, PPF or savings account',
  },
  { kind: 'thing', label: 'Thing you own', title: 'Things you own', example: 'Laptop or car' },
  { kind: 'loan', label: 'Loan', title: 'Loans', example: 'Car loan' },
];

export interface Details {
  kind: Kind;
  name: string;
  /** What it cost in total. Empty when that isn't known, and for loans. */
  paid: number | null;
  /** What it was worth, or what was left of a loan, on the days that was entered. Oldest first. */
  values: { day: string; amount: number }[];
  /** A day such as "2026-12-28", or "". */
  bought: string;
  note: string;
}

export interface Entry extends Details {
  id: string;
}

export const latestValue = ({ values }: Details) => values[values.length - 1];

/** Without a value, it counts at what was paid. */
export const worthOf = (entry: Details) => latestValue(entry)?.amount ?? entry.paid ?? 0;

export const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);

/** Reads "₹1,20,000" as well as "120000". Null when empty, NaN when it isn't an amount. */
export function readAmount(text: string) {
  const digits = text.replace(/[₹,\s]/g, '');
  if (!digits) return null;
  return /^\d*\.?\d*$/.test(digits) ? Number(digits) : NaN;
}

const percent = new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 });

/** "₹62,000 (13.8%)" and whether that is a gain. Undefined when there is nothing to compare. */
export function compare(worth: number, paid: number | null) {
  if (!paid || worth === paid) return undefined;
  const difference = Math.abs(worth - paid);
  return {
    isGain: worth > paid,
    text: `${wholeMoney.format(difference)} (${percent.format(difference / paid)})`,
  };
}
