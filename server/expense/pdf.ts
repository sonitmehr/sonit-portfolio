/// <reference types="node" />
// Unlocks a statement PDF and turns it into lines of text. Text pieces that
// sit far apart on a line (separate table columns) become separate cells.

export interface Cell {
  /** Left and right edges in PDF points. */
  x: number;
  end: number;
  text: string;
}

export interface Line {
  page: number;
  y: number;
  cells: Cell[];
  /** The PDF's own text pieces, left to right, before merging into cells. */
  items: Cell[];
  /** Cells joined by three spaces, so columns stay visible in text dumps. */
  text: string;
}

export class PdfPasswordError extends Error {
  constructor(readonly reason: 'needed' | 'wrong') {
    super(reason === 'needed' ? 'This PDF needs a password' : 'The saved password is wrong');
  }
}

interface TextItem {
  str: string;
  transform: number[];
  width: number;
}

/** Gap (in PDF points) between two text pieces that starts a new cell. */
const CELL_GAP = 6;
/** Pieces whose baselines are this close (in points) share a line. */
const LINE_TOLERANCE = 2.5;

type PdfJs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');
let pdfjsPromise: Promise<PdfJs> | null = null;

function loadPdfJs() {
  // Loaded on first use, so starting the dev server stays fast.
  pdfjsPromise ??= import('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjsPromise;
}

export async function readPdfLines(data: Buffer, password?: string | null): Promise<Line[]> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({
    data: new Uint8Array(data),
    password: password ?? undefined,
    useSystemFonts: false,
    disableFontFace: true,
    verbosity: 0,
  });
  let doc;
  try {
    doc = await task.promise;
  } catch (err) {
    if (err instanceof pdfjs.PasswordException) {
      throw new PdfPasswordError(
        err.code === pdfjs.PasswordResponses.INCORRECT_PASSWORD ? 'wrong' : 'needed',
      );
    }
    throw err;
  }

  try {
    const lines: Line[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const items = (content.items as TextItem[]).filter((i) => 'str' in i && i.str.trim());
      lines.push(...groupLines(items, p));
      page.cleanup();
    }
    return lines;
  } finally {
    await task.destroy();
  }
}

function groupLines(items: TextItem[], page: number): Line[] {
  // Top of the page first, then left to right.
  const sorted = [...items].sort(
    (a, b) => b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4],
  );
  const rows: TextItem[][] = [];
  for (const item of sorted) {
    const row = rows.find((r) => Math.abs(r[0].transform[5] - item.transform[5]) <= LINE_TOLERANCE);
    if (row) row.push(item);
    else rows.push([item]);
  }

  return rows
    .map((row) => {
      row.sort((a, b) => a.transform[4] - b.transform[4]);
      const cells: Cell[] = [];
      let end = -Infinity;
      for (const item of row) {
        const x = item.transform[4];
        const last = cells[cells.length - 1];
        if (last && x - end < CELL_GAP) {
          // A small gap is a space between words; none at all is one word split up.
          last.text += x - end > 1 ? ` ${item.str}` : item.str;
        } else {
          cells.push({ x, end: x + item.width, text: item.str });
        }
        end = Math.max(end, x + item.width);
        cells[cells.length - 1].end = end;
      }
      for (const c of cells) c.text = c.text.replace(/\s+/g, ' ').trim();
      const kept = cells.filter((c) => c.text);
      const items = row
        .filter((i) => i.str.trim())
        .map((i) => ({ x: i.transform[4], end: i.transform[4] + i.width, text: i.str.trim() }));
      return {
        page,
        y: row[0].transform[5],
        cells: kept,
        items,
        text: kept.map((c) => c.text).join('   '),
      };
    })
    .filter((l) => l.cells.length)
    .sort((a, b) => b.y - a.y);
}

/** Plain-text view of a statement: one line per row, columns split by three spaces. */
export function linesToText(lines: Line[]) {
  let page = 0;
  const out: string[] = [];
  for (const line of lines) {
    if (line.page !== page) {
      page = line.page;
      out.push(`\n===== page ${page} =====`);
    }
    out.push(line.text);
  }
  return out.join('\n').trim() + '\n';
}
