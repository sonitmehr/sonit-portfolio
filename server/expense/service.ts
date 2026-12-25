/// <reference types="node" />
// Scans the mailbox, downloads statement PDFs, unlocks them with the saved
// passwords and parses their transactions. Used by the dev-server API
// (plugin.ts) and the command line (scripts/expense.ts).
import type {
  ExpenseState,
  StatementCheck,
  SourceUpdate,
  StatementStatus,
  Transaction,
} from '../../src/expense/types';
import {
  downloadAttachments,
  findPdfAttachments,
  looksLikeStatement,
  type MailCredentials,
} from './mail';
import { PdfPasswordError, linesToText, readPdfLines } from './pdf';
import { pickParser, type StatementTotals } from './parsers';
import { categorize } from './categorize';
import type { CategoryId } from '../../src/expense/categories';
import { Store, type SourceConfig, type StatementRecord } from './store';

export interface ExpenseEnv {
  GMAIL_USER?: string;
  GMAIL_APP_PASSWORD?: string;
}

/** "HDFC Bank <alerts@hdfcbank.net>" → "HDFC Bank"; else a name from the domain. */
function defaultName(address: string, senderName: string) {
  if (senderName.trim()) return senderName.trim();
  const domain = address.split('@')[1] ?? address;
  return domain.split('.')[0].replace(/^\w/, (c) => c.toUpperCase());
}

/** The newest statement of each sender, by the date its email arrived. */
function latestBySource(statements: StatementRecord[]) {
  const latest = new Map<string, StatementRecord>();
  for (const st of statements) {
    const cur = latest.get(st.source);
    if (!cur || st.receivedAt > cur.receivedAt) latest.set(st.source, st);
  }
  return new Set([...latest.values()].map((s) => s.id));
}

/** Whether a statement should be downloaded and read, given its sender's settings. */
function wanted(st: StatementRecord, source: SourceConfig | undefined, latest: Set<string>) {
  if (!source?.enabled) return false;
  return source.latestOnly === false || latest.has(st.id);
}

/** Read successfully before, so its month stays in the history. */
const alreadyRead = (st: StatementRecord) =>
  st.status === 'parsed' || st.status === 'no_transactions';

/**
 * Two statements of one account can cover the same days. A transaction that a
 * newer statement already lists is left out of the older one. Equal rows
 * within one statement are separate payments and all stay.
 */
export function dropRepeats(txns: Transaction[], newestFirst: string[]) {
  const byStatement = new Map<string, Transaction[]>();
  for (const t of txns) {
    const list = byStatement.get(t.statementId);
    if (list) list.push(t);
    else byStatement.set(t.statementId, [t]);
  }
  const kept = new Map<string, number>();
  const result: Transaction[] = [];
  for (const id of newestFirst) {
    const here = new Map<string, number>();
    for (const t of byStatement.get(id) ?? []) {
      const row = [t.source, t.date, t.amount.toFixed(2), t.direction, t.description].join('|');
      const nth = (here.get(row) ?? 0) + 1;
      here.set(row, nth);
      if (nth <= (kept.get(row) ?? 0)) continue;
      result.push(t);
    }
    for (const [row, n] of here) kept.set(row, Math.max(n, kept.get(row) ?? 0));
  }
  return result;
}

type StatementResult = Pick<
  StatementRecord,
  'status' | 'error' | 'transactionCount' | 'parser' | 'moneyOut' | 'moneyIn' | 'check'
>;

const emptyResult = (status: StatementStatus, error: string | null): StatementResult => ({
  status,
  error,
  transactionCount: 0,
  parser: null,
  moneyOut: 0,
  moneyIn: 0,
  check: null,
});

const round = (n: number) => Math.round(n * 100) / 100;
const total = (txns: Transaction[], direction: Transaction['direction']) =>
  round(txns.filter((t) => t.direction === direction).reduce((s, t) => s + t.amount, 0));
const rupees = (n: number) =>
  `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Compares the parsed totals with the figures printed on the statement. */
function checkTotals(
  moneyOut: number,
  moneyIn: number,
  totals: StatementTotals | null,
): StatementCheck | null {
  if (!totals) return null;
  const problems: string[] = [];
  let checked = 0;
  if (totals.debit !== undefined) {
    checked++;
    if (round(totals.debit) !== moneyOut) {
      problems.push(`money out is ${rupees(moneyOut)}, the statement says ${rupees(totals.debit)}`);
    }
  }
  if (totals.credit !== undefined) {
    checked++;
    if (round(totals.credit) !== moneyIn) {
      problems.push(`money in is ${rupees(moneyIn)}, the statement says ${rupees(totals.credit)}`);
    }
  }
  if (totals.opening !== undefined && totals.closing !== undefined) {
    checked++;
    const expected = round(totals.opening - moneyOut + moneyIn);
    if (expected !== round(totals.closing)) {
      problems.push(
        `opening ${rupees(totals.opening)} − out + in gives ${rupees(expected)}, ` +
          `the closing balance is ${rupees(totals.closing)}`,
      );
    }
  }
  if (!checked) return null;
  return problems.length
    ? { ok: false, message: `Does not add up: ${problems.join('; ')}.` }
    : { ok: true, message: 'Adds up to the totals printed on the statement.' };
}

const guessKind = (text: string) =>
  /credit ?card|card statement|\bcc\b/i.test(text) ? 'credit_card' : 'bank';

export class ExpenseService {
  readonly store: Store;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    root: string,
    private readonly env: ExpenseEnv,
  ) {
    this.store = new Store(root);
  }

  private get creds(): MailCredentials | null {
    const user = this.env.GMAIL_USER?.trim();
    // Google shows app passwords in groups of four; the spaces are optional.
    const pass = this.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');
    return user && pass ? { user, pass } : null;
  }

  /** Runs one job at a time, so two scans never write the same files. */
  private exclusive<T>(job: () => Promise<T>): Promise<T> {
    const next = this.queue.then(job, job);
    this.queue = next.catch(() => undefined);
    return next;
  }

  async state(): Promise<ExpenseState> {
    const [config, index, categories] = await Promise.all([
      this.store.loadConfig(),
      this.store.loadIndex(),
      this.store.loadCategories(),
    ]);
    const parsed = index.statements
      .filter((s) => s.status === 'parsed')
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
      .map((s) => s.id);
    const raw = dropRepeats(await this.store.loadTransactions(parsed), parsed);
    const transactions = categorize(
      raw,
      (source) => config.sources[source]?.kind ?? 'bank',
      categories,
    ).sort((a, b) => b.date.localeCompare(a.date));

    const sources = Object.entries(config.sources).map(([address, s]) => {
      const mine = index.statements.filter((st) => st.source === address);
      const latest = [...mine].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))[0];
      return {
        address,
        name: s.name,
        kind: s.kind,
        enabled: s.enabled,
        latestOnly: s.latestOnly !== false,
        hasPassword: !!s.password,
        statementCount: mine.length,
        lastSubject: s.lastSubject,
        looksLikeStatement: s.looksLikeStatement,
        parser: latest?.parser ?? null,
      };
    });
    sources.sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.name.localeCompare(b.name));

    return {
      configured: !!this.creds,
      account: this.creds?.user ?? null,
      lastScan: index.lastScan,
      sources,
      statements: index.statements
        .map((s) => ({
          id: s.id,
          source: s.source,
          subject: s.subject,
          receivedAt: s.receivedAt,
          filename: s.filename,
          status: s.status,
          error: s.error,
          transactionCount: s.transactionCount,
          parser: s.parser,
          moneyOut: s.moneyOut ?? 0,
          moneyIn: s.moneyIn ?? 0,
          check: s.check ?? null,
        }))
        .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)),
      transactions,
      categorySettings: {
        selfNames: categories.selfNames,
        merchantRules: categories.merchantRules,
      },
    };
  }

  /**
   * Sets the category of one transaction (by key) or of every transaction
   * with a payee (by merchant). A null category goes back to automatic.
   */
  setCategory(target: { key?: string; merchant?: string }, category: CategoryId | null) {
    return this.exclusive(async () => {
      const store = await this.store.loadCategories();
      if (target.key) {
        if (category) store.overrides[target.key] = category;
        else delete store.overrides[target.key];
      } else if (target.merchant) {
        const merchant = target.merchant.trim().toUpperCase().slice(0, 120);
        if (category) store.merchantRules[merchant] = category;
        else delete store.merchantRules[merchant];
      }
      await this.store.saveCategories(store);
    });
  }

  /** The names banks print for you, used to spot transfers between your own accounts. */
  setSelfNames(names: string[]) {
    return this.exclusive(async () => {
      const store = await this.store.loadCategories();
      store.selfNames = [...new Set(names.map((n) => n.trim()).filter(Boolean))].slice(0, 20);
      await this.store.saveCategories(store);
    });
  }

  /** Finds PDFs in mail from `from` to `to`, downloads those from enabled senders and parses them. */
  scan(from: string, to: string) {
    return this.exclusive(async () => {
      const creds = this.creds;
      if (!creds) throw new Error('Add GMAIL_USER and GMAIL_APP_PASSWORD to .env first.');
      const found = await findPdfAttachments(creds, from, to);
      const config = await this.store.loadConfig();
      const index = await this.store.loadIndex();
      const known = new Map(index.statements.map((s) => [s.id, s]));

      // Senders seen for the first time are switched on only when their mail looks like a statement.
      for (const a of found.attachments) {
        const statementLike = looksLikeStatement(a.subject, a.filename);
        const existing = config.sources[a.address];
        if (!existing) {
          config.sources[a.address] = {
            name: defaultName(a.address, a.senderName),
            kind: guessKind(`${a.subject} ${a.filename}`),
            enabled: statementLike,
            latestOnly: true,
            password: null,
            looksLikeStatement: statementLike,
            lastSubject: a.subject,
          };
        } else {
          existing.lastSubject = a.subject;
          existing.looksLikeStatement ||= statementLike;
        }
      }

      for (const a of found.attachments) {
        const prev = known.get(a.id);
        known.set(a.id, {
          id: a.id,
          source: a.address,
          subject: a.subject,
          receivedAt: a.receivedAt,
          filename: a.filename,
          uid: a.uid,
          part: a.part,
          mailbox: a.mailbox,
          status: prev?.status ?? 'not_downloaded',
          error: prev?.error ?? null,
          transactionCount: prev?.transactionCount ?? 0,
          parser: prev?.parser ?? null,
          moneyOut: prev?.moneyOut ?? 0,
          moneyIn: prev?.moneyIn ?? 0,
          check: prev?.check ?? null,
        });
      }
      index.statements = [...known.values()];
      index.lastScan = {
        at: new Date().toISOString(),
        from,
        to,
        messages: found.messages,
        attachments: found.attachments.length,
      };
      await this.store.saveConfig(config);
      await this.store.saveIndex(index);

      await this.downloadMissing(creds, index.statements, config.sources);
      await this.processAll();
    });
  }

  private async downloadMissing(
    creds: MailCredentials,
    statements: StatementRecord[],
    sources: Record<string, SourceConfig>,
  ) {
    const index = await this.store.loadIndex();
    const latest = latestBySource(index.statements);
    const missing = statements.filter(
      (s) => wanted(s, sources[s.source], latest) && !this.store.hasPdf(s.id),
    );
    const byMailbox = new Map<string, StatementRecord[]>();
    for (const s of missing) byMailbox.set(s.mailbox, [...(byMailbox.get(s.mailbox) ?? []), s]);
    for (const [mailbox, items] of byMailbox) {
      await downloadAttachments(creds, mailbox, items, (id, data) => this.store.savePdf(id, data));
    }
  }

  /** Unlocks and parses every downloaded statement from enabled senders (or one sender). */
  private async processAll(onlySource?: string) {
    const config = await this.store.loadConfig();
    const index = await this.store.loadIndex();
    const latest = latestBySource(index.statements);
    for (const st of index.statements) {
      if (onlySource && st.source !== onlySource) continue;
      const source = config.sources[st.source];
      const skip = !!source?.enabled && !wanted(st, source, latest);
      // "Latest only" skips older statements, but keeps months that were read when they were new.
      if (skip && alreadyRead(st)) continue;
      if (skip || !source?.enabled || !this.store.hasPdf(st.id)) {
        if (skip) await this.store.clearResults(st.id);
        Object.assign(st, emptyResult(skip ? 'skipped' : 'not_downloaded', null));
        continue;
      }
      Object.assign(st, await this.processOne(st, source));
    }
    await this.store.saveIndex(index);
  }

  private async processOne(st: StatementRecord, source: SourceConfig): Promise<StatementResult> {
    await this.store.clearResults(st.id);

    let lines;
    try {
      lines = await readPdfLines(await this.store.readPdf(st.id), source.password);
    } catch (err) {
      if (err instanceof PdfPasswordError) {
        return emptyResult(
          err.reason === 'wrong' && source.password ? 'wrong_password' : 'needs_password',
          null,
        );
      }
      return emptyResult('error', err instanceof Error ? err.message : String(err));
    }

    const text = linesToText(lines);
    await this.store.saveText(st.id, text);
    const ctx = {
      kind: source.kind,
      address: st.source,
      name: source.name,
      receivedOn: st.receivedAt.slice(0, 10),
    };
    const parser = pickParser(ctx, text);
    if (!parser) return emptyResult('unsupported', null);

    const { transactions, totals } = parser.parse(lines, ctx);
    const txns: Transaction[] = transactions.map((t, i) => ({
      id: `${st.id}-${i}`,
      statementId: st.id,
      source: st.source,
      ...t,
    }));
    await this.store.saveTransactions(st.id, txns);
    const moneyOut = total(txns, 'debit');
    const moneyIn = total(txns, 'credit');
    return {
      status: txns.length ? 'parsed' : 'no_transactions',
      error: null,
      transactionCount: txns.length,
      parser: parser.id,
      moneyOut,
      moneyIn,
      check: checkTotals(moneyOut, moneyIn, totals),
    };
  }

  /** Saves a sender's settings, then downloads and re-reads its statements. */
  updateSource(address: string, update: SourceUpdate) {
    return this.exclusive(async () => {
      const config = await this.store.loadConfig();
      const source = config.sources[address];
      if (!source) throw new Error(`Unknown sender ${address}`);
      if (typeof update.name === 'string' && update.name.trim())
        source.name = update.name.trim().slice(0, 80);
      if (update.kind === 'bank' || update.kind === 'credit_card') source.kind = update.kind;
      if (typeof update.enabled === 'boolean') source.enabled = update.enabled;
      if (typeof update.latestOnly === 'boolean') source.latestOnly = update.latestOnly;
      if (typeof update.password === 'string') source.password = update.password || null;
      await this.store.saveConfig(config);

      const creds = this.creds;
      if (creds && source.enabled) {
        const index = await this.store.loadIndex();
        await this.downloadMissing(
          creds,
          index.statements.filter((s) => s.source === address),
          config.sources,
        );
      }
      await this.processAll(address);
    });
  }

  /** Re-reads every downloaded statement, e.g. after a parser changed. */
  reprocess() {
    return this.exclusive(() => this.processAll());
  }
}
