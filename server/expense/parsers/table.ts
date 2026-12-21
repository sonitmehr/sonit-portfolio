// Reads a statement's transaction table using where each word sits on the
// page. Column positions come from the table's header row, so a bank
// parser only has to name its columns.
import type { Cell, Line } from '../pdf';
import { matchDate } from './common';

export type ColumnKey =
  'date' | 'valueDate' | 'details' | 'ref' | 'category' | 'debit' | 'credit' | 'amount' | 'balance';

const NUMERIC = new Set<ColumnKey>(['debit', 'credit', 'amount', 'balance']);

export interface TableSpec {
  /** A line matching this is the table's header row. */
  header: RegExp;
  /** Header labels, left to right. Columns not found in a header are left out. */
  columns: { key: ColumnKey; label: RegExp }[];
  /** A line matching this ends the table (until the next header). */
  end: RegExp;
  /** Lines inside the table to leave out, such as opening balance rows. */
  ignore?: RegExp;
  /**
   * Where wrapped description lines go: 'below' adds them to the row above,
   * 'nearest' to the closest row on the page (for banks that centre the
   * row's date among its description lines).
   */
  wrap: 'below' | 'nearest';
}

export interface TableRow {
  date: string;
  details: string;
  cols: Partial<Record<ColumnKey, string>>;
  page: number;
  y: number;
}

interface Column {
  key: ColumnKey;
  x: number;
  end: number;
}

/** Header lines can span a few text lines (e.g. "Value" above "Date"). */
const HEADER_SPAN = 14;
/** Text starting this far left of a header still belongs to that column. */
const TEXT_SLACK = 5;
/** Right-aligned numbers may run a little past their header on either side. */
const NUM_LEFT = 15;
const NUM_RIGHT = 25;

const NUMBER_TOKEN = /^(?:[-+]?[\d,]*\d(?:\.\d+)?|-|null|cr\.?|dr\.?|\((?:cr|dr)\))$/i;

/** Splits PDF text pieces into words, estimating each word's position from its share of the piece. */
function words(items: Cell[]): Cell[] {
  const out: Cell[] = [];
  for (const item of items) {
    const perChar = (item.end - item.x) / Math.max(item.text.length, 1);
    const re = /\S+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(item.text))) {
      const x = item.x + m.index * perChar;
      out.push({ x, end: x + m[0].length * perChar, text: m[0] });
    }
  }
  return out;
}

function findColumns(header: Line[], spec: TableSpec): Column[] {
  const cells = header.flatMap((l) => l.cells).sort((a, b) => a.x - b.x);
  const used = new Set<Cell>();
  const cols: Column[] = [];
  let minX = -Infinity;
  for (const { key, label } of spec.columns) {
    const cell = cells.find((c) => !used.has(c) && c.x > minX && label.test(c.text));
    if (!cell) continue;
    used.add(cell);
    cols.push({ key, x: cell.x, end: cell.end });
    minX = cell.x;
  }
  return cols;
}

/** Puts each word of a line into a column. */
function assign(line: Line, cols: Column[]): Partial<Record<ColumnKey, string>> {
  const numeric = cols.filter((c) => NUMERIC.has(c.key));
  const text = cols.filter((c) => !NUMERIC.has(c.key)).sort((a, b) => a.x - b.x);
  const out: Partial<Record<ColumnKey, string[]>> = {};
  const put = (key: ColumnKey, word: string) => (out[key] ??= []).push(word);
  let lastNumeric: ColumnKey | null = null;

  for (const w of words(line.items)) {
    const center = (w.x + w.end) / 2;
    if (NUMBER_TOKEN.test(w.text)) {
      // A Cr/Dr marker printed as its own word belongs with the number before it.
      if (/^\(?(cr|dr)\.?\)?$/i.test(w.text) && lastNumeric) {
        put(lastNumeric, w.text);
        continue;
      }
      const near = numeric
        .filter((c) => center >= c.x - NUM_LEFT && center <= c.end + NUM_RIGHT)
        .sort((a, b) => Math.abs(a.end - w.end) - Math.abs(b.end - w.end))[0];
      if (near) {
        put(near.key, w.text);
        lastNumeric = near.key;
        continue;
      }
    }
    lastNumeric = null;
    const col = [...text].reverse().find((c) => w.x >= c.x - TEXT_SLACK) ?? text[0];
    if (col) put(col.key, w.text);
  }

  const joined: Partial<Record<ColumnKey, string>> = {};
  for (const [k, v] of Object.entries(out)) joined[k as ColumnKey] = v.join(' ');
  return joined;
}

/**
 * Text in the date and value-date columns after the date itself is part of
 * the description (some banks start descriptions left of their header).
 */
function splitDate(cols: Partial<Record<ColumnKey, string>>) {
  const dated = matchDate(cols.date ?? '');
  const extra: string[] = [];
  if (dated?.rest) extra.push(dated.rest);
  else if (!dated && cols.date) extra.push(cols.date);
  if (cols.valueDate) {
    const v = matchDate(cols.valueDate);
    if (v) {
      if (v.rest) extra.push(v.rest);
    } else extra.push(cols.valueDate);
  }
  const details = [...extra, cols.details ?? ''].join(' ').replace(/\s+/g, ' ').trim();
  return { date: dated?.date ?? null, details };
}

export function readTable(lines: Line[], spec: TableSpec): TableRow[] {
  const rows: TableRow[] = [];
  let cols: Column[] | null = null;
  let page = 0;
  // Description pieces waiting for 'nearest' placement, per page.
  let fragments: { y: number; text: string }[] = [];
  let pageRows: (TableRow & { parts: { y: number; text: string }[] })[] = [];
  const headerLines = new Set<Line>();

  const flushPage = () => {
    for (const f of fragments) {
      const target = pageRows.reduce<(typeof pageRows)[number] | null>(
        (best, r) => (!best || Math.abs(r.y - f.y) < Math.abs(best.y - f.y) ? r : best),
        null,
      );
      target?.parts.push(f);
    }
    for (const r of pageRows) {
      r.details = r.parts
        .sort((a, b) => b.y - a.y)
        .map((p) => p.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      const { parts: _parts, ...row } = r;
      void _parts;
      rows.push(row);
    }
    fragments = [];
    pageRows = [];
  };

  for (const line of lines) {
    if (line.page !== page) {
      flushPage();
      page = line.page;
      cols = null;
    }
    if (spec.header.test(line.text)) {
      const near = lines.filter(
        (l) => l.page === line.page && Math.abs(l.y - line.y) <= HEADER_SPAN,
      );
      const found = findColumns(near, spec);
      cols = found.some((c) => c.key === 'date') ? found : null;
      // Header lines below the main one (e.g. "No." under "Chq") are not rows.
      for (const l of near) headerLines.add(l);
      continue;
    }
    if (!cols || headerLines.has(line)) continue;
    if (spec.end.test(line.text)) {
      cols = null;
      continue;
    }
    if (spec.ignore?.test(line.text)) continue;

    const assigned = assign(line, cols);
    const { date, details } = splitDate(assigned);
    if (date) {
      const row = {
        date,
        details: '',
        cols: assigned,
        page: line.page,
        y: line.y,
        parts: [] as { y: number; text: string }[],
      };
      if (details) row.parts.push({ y: line.y, text: details });
      pageRows.push(row);
    } else if (details) {
      if (spec.wrap === 'below')
        pageRows[pageRows.length - 1]?.parts.push({ y: line.y, text: details });
      else fragments.push({ y: line.y, text: details });
    }
  }
  flushPage();
  return rows;
}

/** Reads a number printed in a table cell: "1,23,456.78", "999.00 Cr", "0", "-" or "null". */
export function cellAmount(
  text: string | undefined,
): { value: number; marker: 'credit' | 'debit' | null } | null {
  if (!text) return null;
  const m = text.replace(/,/g, '').match(/([-+]?\d+(?:\.\d+)?)\s*\(?\s*(cr|dr)?/i);
  if (!m) return null;
  const marker = m[2] ? (m[2].toLowerCase() === 'cr' ? 'credit' : 'debit') : null;
  return { value: Math.abs(Number(m[1])), marker };
}
