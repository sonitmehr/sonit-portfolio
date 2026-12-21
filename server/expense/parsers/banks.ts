// One parser per bank layout, written from real statements (Nov 2026).
// Each also reads the totals the statement prints about itself, so the page
// can show whether the parsed transactions add up.
import type { Line } from '../pdf';
import {
  findAmounts,
  type ParsedTransaction,
  type StatementParser,
  type StatementTotals,
} from './common';
import { cellAmount, readTable, type TableRow, type TableSpec } from './table';

/** A balance printed with Dr is overdrawn, so it counts as negative. */
const signed = (a: { value: number; marker: string | null }) =>
  a.marker === 'debit' ? -a.value : a.value;

const sum = (values: number[]) => Math.round(values.reduce((s, v) => s + v, 0) * 100) / 100;

/** Amounts on the first of the next `look` lines that has at least `min` of them. */
function amountsAfter(lines: Line[], re: RegExp, min: number, look = 3) {
  const i = lines.findIndex((l) => re.test(l.text));
  if (i < 0) return null;
  for (const l of lines.slice(i + 1, i + 1 + look)) {
    const found = findAmounts(l.text);
    if (found.length >= min) return found;
  }
  return null;
}

/** The last amount on every line matching `re`, added up (statements with several accounts). */
function lastAmounts(lines: Line[], re: RegExp) {
  const values = lines
    .filter((l) => re.test(l.text))
    .map((l) => findAmounts(l.text).at(-1))
    .filter((a) => a !== undefined)
    .map((a) => signed(a));
  return values.length ? sum(values) : undefined;
}

/** A bank account row: money is in the Withdrawal (debit) or Deposit (credit) column. */
function accountRow(row: TableRow): ParsedTransaction | null {
  const debit = cellAmount(row.cols.debit)?.value ?? 0;
  const credit = cellAmount(row.cols.credit)?.value ?? 0;
  const bal = cellAmount(row.cols.balance);
  if (!(debit > 0) === !(credit > 0)) return null;
  return {
    date: row.date,
    description: row.details,
    amount: debit || credit,
    direction: debit ? 'debit' : 'credit',
    balance: bal ? signed(bal) : null,
  };
}

/** A credit card row: one amount column, with Cr on payments and refunds. */
function cardRow(row: TableRow): ParsedTransaction | null {
  const amt = cellAmount(row.cols.amount);
  if (!amt?.value) return null;
  return {
    date: row.date,
    description: row.details,
    amount: amt.value,
    direction: amt.marker === 'credit' ? 'credit' : 'debit',
    balance: null,
  };
}

function tableParser(opts: {
  id: string;
  sender: RegExp;
  spec: TableSpec;
  row: (row: TableRow) => ParsedTransaction | null;
  totals: (lines: Line[]) => StatementTotals | null;
}): StatementParser {
  return {
    id: opts.id,
    matches: (ctx, text) =>
      opts.sender.test(ctx.address) && text.split('\n').some((l) => opts.spec.header.test(l)),
    parse: (lines) => ({
      transactions: readTable(lines, opts.spec)
        .map(opts.row)
        .filter((t): t is ParsedTransaction => t !== null),
      totals: opts.totals(lines),
    }),
  };
}

export const axisBank = tableParser({
  id: 'axis-bank',
  sender: /@axis\.?bank\.(in|com)$/,
  spec: {
    header: /^Date\s+Transaction Details\s+Chq/,
    columns: [
      { key: 'date', label: /^Date$/ },
      { key: 'details', label: /^Transaction Details/ },
      { key: 'ref', label: /^Chq/ },
      { key: 'debit', label: /^Withdrawal/ },
      { key: 'credit', label: /^Deposits?$/ },
      { key: 'balance', label: /^Balance/ },
    ],
    end: /^Closing Balance|^Total\b|^Page \d+ of|^To know your/i,
    ignore: /^Opening Balance/i,
    wrap: 'below',
  },
  row: accountRow,
  totals: (lines) => {
    // Each account ends with "Closing Balance" then "Total <withdrawals> <deposits>".
    const debit: number[] = [];
    const credit: number[] = [];
    lines.forEach((l, i) => {
      if (/^Total\b/.test(l.text) && /^Closing Balance/.test(lines[i - 1]?.text ?? '')) {
        const a = findAmounts(l.text);
        if (a.length === 2) {
          debit.push(a[0].value);
          credit.push(a[1].value);
        }
      }
    });
    return {
      debit: debit.length ? sum(debit) : undefined,
      credit: credit.length ? sum(credit) : undefined,
      opening: lastAmounts(lines, /^Opening Balance\s/),
      closing: lastAmounts(lines, /^Closing Balance\s/),
    };
  },
});

export const axisCard = tableParser({
  id: 'axis-card',
  sender: /@axis\.?bank\.(in|com)$/,
  spec: {
    header: /^DATE\s+TRANSACTION DETAILS/,
    columns: [
      { key: 'date', label: /^DATE$/ },
      { key: 'details', label: /^TRANSACTION DETAILS/ },
      { key: 'category', label: /^MERCHANT CATEGORY/ },
      { key: 'amount', label: /^AMOUNT/ },
    ],
    end: /End of Statement/i,
    ignore: /^Card No/i,
    wrap: 'below',
  },
  row: cardRow,
  totals: (lines) => {
    // Previous Balance - Payments - Credits + Purchase + Cash Advance + Other Debit&Charges = Total Payment Due
    const a = amountsAfter(lines, /^Previous Balance\s*-\s*Payments/, 7);
    if (!a) return null;
    return {
      credit: sum([a[1].value, a[2].value]),
      debit: sum([a[3].value, a[4].value, a[5].value]),
    };
  },
});

export const auBank = tableParser({
  id: 'au-bank',
  sender: /@aubank\.in$/,
  spec: {
    header: /Description\/Narration/,
    columns: [
      { key: 'date', label: /^Date$/ },
      { key: 'details', label: /^Description/ },
      { key: 'valueDate', label: /^Value$/ },
      { key: 'ref', label: /^Chq/ },
      { key: 'debit', label: /^Withdrawals/ },
      { key: 'credit', label: /^Deposits/ },
      { key: 'balance', label: /^Balance/ },
    ],
    end: /^Need Help|^Summary of UPI|^Call 1800/i,
    wrap: 'nearest',
  },
  row: accountRow,
  totals: (lines) => {
    // "Opening Balance  Total Deposits  Total Withdrawals  Closing Balance", then the
    // deposits and withdrawals, then the opening and closing balance.
    const i = lines.findIndex((l) =>
      /^Opening Balance\s+Total Deposits\s+Total Withdrawals/.test(l.text),
    );
    if (i < 0) return null;
    const flows = findAmounts(lines[i + 1]?.text ?? '');
    const balances = findAmounts(lines[i + 2]?.text ?? '');
    return {
      credit: flows[0]?.value,
      debit: flows[1]?.value,
      opening: balances[0] ? signed(balances[0]) : undefined,
      closing: balances[1] ? signed(balances[1]) : undefined,
    };
  },
});

export const indusInd = tableParser({
  id: 'indusind',
  sender: /@indusind\.(com|bank\.in)$/,
  spec: {
    header: /^Date\s+Particulars\s+Chq/,
    columns: [
      { key: 'date', label: /^Date$/ },
      { key: 'details', label: /^Particulars$/ },
      { key: 'ref', label: /^Chq/ },
      { key: 'debit', label: /^Withdrawal/ },
      { key: 'credit', label: /^Deposit/ },
      { key: 'balance', label: /^Balance/ },
    ],
    end: /Carried Forward|computer generated/i,
    ignore: /Brought Forward/i,
    wrap: 'below',
  },
  row: accountRow,
  totals: (lines) => ({
    opening: lastAmounts(lines, /Brought Forward/i),
    closing: lastAmounts(lines, /Carried Forward/i),
  }),
});

export const sbi = tableParser({
  id: 'sbi',
  sender: /sbi/,
  spec: {
    header: /^Date\s+Transaction Reference/,
    columns: [
      { key: 'date', label: /^Date$/ },
      { key: 'details', label: /^Transaction Reference/ },
      { key: 'ref', label: /^Ref\.?\s*No/ },
      { key: 'credit', label: /^Credit$/ },
      { key: 'debit', label: /^Debit$/ },
      { key: 'balance', label: /^Balance$/ },
    ],
    end: /Your Closing Balance|All dates are/i,
    ignore: /Your Opening Balance/i,
    wrap: 'nearest',
  },
  row: accountRow,
  totals: (lines) => ({
    opening: lastAmounts(lines, /Your Opening Balance/i),
    closing: lastAmounts(lines, /Your Closing Balance/i),
  }),
});

export const dbs = tableParser({
  id: 'dbs',
  sender: /@dbs\.com$/,
  spec: {
    header: /^Transaction Date\s+Value Date\s+Details/,
    columns: [
      { key: 'date', label: /^Transaction Date/ },
      { key: 'valueDate', label: /^Value Date/ },
      { key: 'details', label: /^Details/ },
      { key: 'debit', label: /^Debit$/ },
      { key: 'credit', label: /^Credit$/ },
      { key: 'balance', label: /^Balance$/ },
    ],
    end: /^Closing Balance|End of Statement|^PRIVATE & CONFIDENTIAL/i,
    ignore: /^Opening Balance/i,
    // Not seen yet: November had no transactions. Check when one appears.
    wrap: 'below',
  },
  row: accountRow,
  totals: (lines) => ({
    opening: lastAmounts(lines, /^Opening Balance\s/),
    closing: lastAmounts(lines, /^Closing Balance\s/),
  }),
});

export const idfc = tableParser({
  id: 'idfc',
  sender: /idfcfirst/,
  spec: {
    header: /^Date and Time\s+Value Date/,
    columns: [
      { key: 'date', label: /^Date and Time/ },
      { key: 'valueDate', label: /^Value Date/ },
      { key: 'details', label: /^Transaction Details/ },
      { key: 'ref', label: /^Ref/ },
      { key: 'debit', label: /^Withdrawals/ },
      { key: 'credit', label: /^Deposits/ },
      { key: 'balance', label: /^Balance/ },
    ],
    end: /^CUSTOMER NAME|^Closing Balance|^REGISTERED OFFICE|End of the statement/i,
    ignore: /^Opening Balance/i,
    // Not seen yet: November had no transactions. Check when one appears.
    wrap: 'below',
  },
  row: accountRow,
  totals: (lines) => {
    // Opening Balance | No. of withdrawals | No. of deposits | Withdrawals | Deposits | Closing Balance
    const a = amountsAfter(lines, /^Opening Balance\s+Number of/, 4);
    if (!a) return null;
    return { opening: signed(a[0]), debit: a[1].value, credit: a[2].value, closing: signed(a[3]) };
  },
});

export const BANK_PARSERS: StatementParser[] = [
  axisCard,
  axisBank,
  auBank,
  indusInd,
  sbi,
  dbs,
  idfc,
];
