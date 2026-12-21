// Helpers shared by every statement parser.
import type { Direction, SourceKind } from '../../../src/expense/types';
import type { Line } from '../pdf';

export interface ParsedTransaction {
  date: string;
  description: string;
  amount: number;
  direction: Direction;
  balance: number | null;
}

export interface ParseContext {
  kind: SourceKind;
  /** Sender address and name, for parsers that serve one bank. */
  address: string;
  name: string;
  /** The email arrived on this date (YYYY-MM-DD). Years missing from dates come from it. */
  receivedOn: string;
}

/**
 * Figures the statement prints about itself, used to check the parse. Give
 * the totals when the statement prints them; otherwise the opening and
 * closing balance of a bank account (closing = opening - out + in).
 */
export interface StatementTotals {
  debit?: number;
  credit?: number;
  opening?: number;
  closing?: number;
}

export interface ParseResult {
  transactions: ParsedTransaction[];
  totals: StatementTotals | null;
}

export interface StatementParser {
  /** Short id shown on the page, e.g. "axis-bank". */
  id: string;
  /** True when this parser knows the statement: by sender, and by a heading in its text. */
  matches(ctx: ParseContext, text: string): boolean;
  parse(lines: Line[], ctx: ParseContext): ParseResult;
}

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*';

/**
 * Date formats seen on Indian bank statements. Each regex matches at the
 * start of the text, so `matchDate` can strip a date off the front of a line.
 */
const DATE_PATTERNS: { re: RegExp; read: (m: RegExpMatchArray) => [number, number, number] }[] = [
  // 2026-11-05
  { re: /^(\d{4})-(\d{2})-(\d{2})\b/, read: (m) => [+m[1], +m[2], +m[3]] },
  // 05/11/2026, 05-11-2026, 05.11.2026, 05/11/26
  {
    re: /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/,
    read: (m) => [year(m[3]), +m[2], +m[1]],
  },
  // 05 Nov 2026, 05-Nov-2026, 05 Nov 26, 05Nov26, 05 November, 2026
  {
    re: new RegExp(`^(\\d{1,2})[ -]?${MON}[ ,-]*(\\d{4}|\\d{2})\\b`, 'i'),
    read: (m) => [year(m[3]), MONTHS[m[2].toLowerCase()], +m[1]],
  },
  // Nov 05, 2026
  {
    re: new RegExp(`^${MON} (\\d{1,2}),? (\\d{4})\\b`, 'i'),
    read: (m) => [+m[3], MONTHS[m[1].toLowerCase()], +m[2]],
  },
];

function year(y: string) {
  return y.length === 2 ? 2000 + +y : +y;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Reads a date at the start of `text`. Returns it as YYYY-MM-DD with the rest of the text. */
export function matchDate(text: string): { date: string; rest: string } | null {
  const t = text.trimStart();
  for (const { re, read } of DATE_PATTERNS) {
    const m = t.match(re);
    if (!m) continue;
    const [y, mo, d] = read(m);
    if (!mo || mo > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) continue;
    let rest = t.slice(m[0].length);
    // Drop a time of day such as "14:05:33" or "02:15 PM".
    rest = rest.replace(/^\s*\d{1,2}:\d{2}(:\d{2})?(\s*[AP]M)?\b/i, '');
    return { date: `${y}-${pad(mo)}-${pad(d)}`, rest: rest.trim() };
  }
  return null;
}

/**
 * An amount with paise, such as 1,23,456.78 or 999.00, optionally with a
 * currency sign before it and Cr/Dr after it. Paise are required so that
 * reference numbers and card digits are not read as money.
 */
const AMOUNT_RE =
  /(?:₹|\brs\.?|\binr)?\s*([+-])?\s*(\d{1,3}(?:,\d{2,3})+|\d+)\.(\d{2})(?!\d)\s*(cr|dr|c|d)?\b/gi;

export interface Amount {
  value: number;
  /** "credit" or "debit" when the statement printed Cr/Dr or a sign. */
  marker: Direction | null;
  index: number;
  end: number;
}

export function findAmounts(text: string): Amount[] {
  const out: Amount[] = [];
  for (const m of text.matchAll(AMOUNT_RE)) {
    const value = Number(`${m[2].replace(/,/g, '')}.${m[3]}`);
    const suffix = m[4]?.toLowerCase();
    let marker: Direction | null = null;
    if (suffix === 'cr' || suffix === 'c' || m[1] === '+') marker = 'credit';
    else if (suffix === 'dr' || suffix === 'd' || m[1] === '-') marker = 'debit';
    out.push({ value, marker, index: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  }
  return out;
}
