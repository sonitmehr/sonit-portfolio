/// <reference types="node" />
// Everything the expense tracker keeps lives in .data/expense/, which is
// gitignored. Only the page's "Save online" button copies anything out of it
// (transactions and categories; see src/expense/online.ts):
//   config.json          senders, their names, types and PDF passwords
//   statements.json      every statement PDF found by a scan, and its status
//   pdfs/<id>.pdf        the PDFs as the bank sent them (still locked)
//   text/<id>.txt        unlocked text, used to write bank-specific parsers
//   transactions/<id>.json  transactions read from each statement
//   categories.json      your names, payee categories and per-transaction categories
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CategoryStore } from './categorize';
import type {
  ScanInfo,
  SourceKind,
  StatementCheck,
  StatementStatus,
  Transaction,
} from '../../src/expense/types';

export interface SourceConfig {
  name: string;
  kind: SourceKind;
  enabled: boolean;
  /** Missing in files saved before this setting existed; treated as true. */
  latestOnly?: boolean;
  password: string | null;
  looksLikeStatement: boolean;
  lastSubject: string;
}

export interface Config {
  sources: Record<string, SourceConfig>;
}

export interface StatementRecord {
  id: string;
  source: string;
  subject: string;
  receivedAt: string;
  filename: string;
  /** IMAP UID and body part, so the PDF can be downloaded later. */
  uid: number;
  part: string;
  mailbox: string;
  status: StatementStatus;
  error: string | null;
  transactionCount: number;
  parser: string | null;
  /** Missing in files saved before parsers checked their totals. */
  moneyOut?: number;
  moneyIn?: number;
  check?: StatementCheck | null;
}

export interface Index {
  lastScan: ScanInfo | null;
  statements: StatementRecord[];
}

export class Store {
  readonly dir: string;

  constructor(root: string) {
    this.dir = join(root, '.data', 'expense');
  }

  pdfPath(id: string) {
    return join(this.dir, 'pdfs', `${id}.pdf`);
  }

  textPath(id: string) {
    return join(this.dir, 'text', `${id}.txt`);
  }

  private txPath(id: string) {
    return join(this.dir, 'transactions', `${id}.json`);
  }

  hasPdf(id: string) {
    return existsSync(this.pdfPath(id));
  }

  loadConfig() {
    return this.readJson<Config>('config.json', { sources: {} });
  }

  saveConfig(config: Config) {
    return this.writeJson('config.json', config);
  }

  loadCategories() {
    return this.readJson<CategoryStore>('categories.json', {
      selfNames: [],
      merchantRules: {},
      overrides: {},
    });
  }

  saveCategories(store: CategoryStore) {
    return this.writeJson('categories.json', store);
  }

  loadIndex() {
    return this.readJson<Index>('statements.json', { lastScan: null, statements: [] });
  }

  saveIndex(index: Index) {
    return this.writeJson('statements.json', index);
  }

  async savePdf(id: string, data: Buffer) {
    await this.write(this.pdfPath(id), data);
  }

  readPdf(id: string) {
    return readFile(this.pdfPath(id));
  }

  async saveText(id: string, text: string) {
    await this.write(this.textPath(id), text);
  }

  async saveTransactions(id: string, txns: Transaction[]) {
    await this.write(this.txPath(id), JSON.stringify(txns, null, 2));
  }

  async clearResults(id: string) {
    await rm(this.txPath(id), { force: true });
    await rm(this.textPath(id), { force: true });
  }

  async loadTransactions(ids: string[]) {
    const all: Transaction[] = [];
    for (const id of ids) {
      try {
        all.push(...(JSON.parse(await readFile(this.txPath(id), 'utf8')) as Transaction[]));
      } catch {
        // Not parsed yet.
      }
    }
    return all;
  }

  private async readJson<T>(name: string, fallback: T): Promise<T> {
    try {
      return JSON.parse(await readFile(join(this.dir, name), 'utf8')) as T;
    } catch {
      return fallback;
    }
  }

  private writeJson(name: string, value: unknown) {
    return this.write(join(this.dir, name), JSON.stringify(value, null, 2));
  }

  /** Writes through a temporary file so a crash never leaves half a file. */
  private async write(path: string, data: string | Buffer) {
    await mkdir(join(path, '..'), { recursive: true });
    const tmp = `${path}.tmp`;
    await writeFile(tmp, data);
    await rename(tmp, path);
  }
}
