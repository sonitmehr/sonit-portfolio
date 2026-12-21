import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ApiUnavailable, expenseApi } from '../../expense/api';
import type { ExpenseState, SourceInfo, SourceKind, StatementInfo } from '../../expense/types';
import { CATEGORIES, type CategoryId } from '../../expense/categories';
import Spending, { CategorySelect } from './Spending';
import './ExpenseTracker.css';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const day = (d: Date) => {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};
const shortDate = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const KIND_LABEL: Record<SourceKind, string> = { bank: 'Bank account', credit_card: 'Credit card' };

type Load =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; state: ExpenseState };

export default function ExpenseTracker() {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | 'all'>('all');

  const run = useCallback(async (label: string | null, job: () => Promise<ExpenseState>) => {
    setBusy(label);
    setNotice(null);
    try {
      setLoad({ kind: 'ready', state: await job() });
      return true;
    } catch (err) {
      if (err instanceof ApiUnavailable) setLoad({ kind: 'unavailable' });
      else if (label) setNotice(err instanceof Error ? err.message : String(err));
      else setLoad({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
      return false;
    } finally {
      setBusy(null);
    }
  }, []);

  useEffect(() => {
    document.title = 'Expense tracker | Sonit Admin';
    run(null, expenseApi.state);
  }, [run]);

  if (load.kind === 'loading') return <p className="exp-muted">Loading…</p>;
  if (load.kind === 'unavailable') return <LocalOnly />;
  if (load.kind === 'error') {
    return (
      <div className="exp-banner exp-banner-error" role="alert">
        {load.message}
      </div>
    );
  }

  const { state } = load;
  return (
    <div className="exp-page">
      <p className="exp-intro">
        Reads bank and credit card statements from your Gmail, unlocks them with the passwords you
        save here, and lists the transactions. Everything stays on this computer in{' '}
        <code>.data/expense/</code>.
      </p>

      {notice && (
        <div className="exp-banner exp-banner-error" role="alert">
          {notice}
        </div>
      )}

      {!state.configured ? (
        <SetupSteps />
      ) : (
        <ScanCard
          state={state}
          busy={busy}
          onScan={(from, to) => run('scan', () => expenseApi.scan(from, to))}
          onReprocess={() => run('reprocess', expenseApi.reprocess)}
        />
      )}

      {state.transactions.length > 0 && (
        <Spending
          state={state}
          disabled={!!busy}
          onPickCategory={(category) => {
            setCategoryFilter(category);
            document.getElementById('exp-transactions')?.scrollIntoView({ behavior: 'smooth' });
          }}
          onSetMerchant={(merchant, category) =>
            run('category', () => expenseApi.setCategory({ merchant }, category))
          }
          onSetSelfNames={(names) => run('names', () => expenseApi.setSelfNames(names))}
        />
      )}

      {state.sources.length > 0 && (
        <Senders
          state={state}
          busy={busy}
          onSave={(address, update) =>
            run(`source:${address}`, () => expenseApi.updateSource(address, update))
          }
        />
      )}

      {state.statements.length > 0 && <Statements state={state} />}

      {state.transactions.length > 0 && (
        <Transactions
          state={state}
          disabled={!!busy}
          category={categoryFilter}
          onCategoryFilter={setCategoryFilter}
          onSetCategory={(key, category) =>
            run('category', () => expenseApi.setCategory({ key }, category))
          }
        />
      )}
    </div>
  );
}

function LocalOnly() {
  return (
    <section className="exp-card">
      <h2>Runs on your computer only</h2>
      <p className="exp-muted">
        The expense tracker reads your mail through a small server that starts with{' '}
        <code>npm run dev</code>. Open this page from the local dev server (usually{' '}
        <code>http://localhost:5173/expense-tracker</code>) and sign in with your admin account.
      </p>
    </section>
  );
}

function SetupSteps() {
  return (
    <section className="exp-card">
      <h2>Connect Gmail</h2>
      <ol className="exp-steps">
        <li>Turn on 2-Step Verification for your Google account, if it isn&apos;t on already.</li>
        <li>
          Open <strong>myaccount.google.com/apppasswords</strong>, make an app password called
          &ldquo;Expense tracker&rdquo; and copy the 16 letters.
        </li>
        <li>
          Add two lines to the <code>.env</code> file in the project folder:
          <pre className="exp-code">
            GMAIL_USER=you@gmail.com{'\n'}GMAIL_APP_PASSWORD=abcd efgh ijkl mnop
          </pre>
        </li>
        <li>
          Stop <code>npm run dev</code>, start it again, and reload this page.
        </li>
      </ol>
      <p className="exp-muted">
        The app password only lives in <code>.env</code>, which is never committed. You can delete
        it from the same Google page at any time.
      </p>
    </section>
  );
}

function ScanCard({
  state,
  busy,
  onScan,
  onReprocess,
}: {
  state: ExpenseState;
  busy: string | null;
  onScan: (from: string, to: string) => void;
  onReprocess: () => void;
}) {
  const [to, setTo] = useState(() => day(new Date()));
  const [from, setFrom] = useState(() => day(new Date(Date.now() - 30 * 86_400_000)));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onScan(from, to);
  };

  return (
    <section className="exp-card">
      <h2>Scan mail</h2>
      <form className="exp-scan" onSubmit={submit}>
        <label>
          From
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => setFrom(e.target.value)}
            required
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={to}
            min={from}
            onChange={(e) => setTo(e.target.value)}
            required
          />
        </label>
        <button type="submit" className="exp-btn exp-btn-primary" disabled={!!busy}>
          {busy === 'scan' ? 'Scanning…' : 'Scan mailbox'}
        </button>
        {state.statements.length > 0 && (
          <button type="button" className="exp-btn" disabled={!!busy} onClick={onReprocess}>
            {busy === 'reprocess' ? 'Reading…' : 'Re-read statements'}
          </button>
        )}
      </form>
      <p className="exp-muted" aria-live="polite">
        {busy === 'scan'
          ? `Searching ${state.account} for PDF attachments. This can take a minute.`
          : state.lastScan
            ? `Last scan ${shortDate(state.lastScan.at)}: ${state.lastScan.attachments} PDF(s) in ` +
              `${state.lastScan.messages} email(s) from ${shortDate(state.lastScan.from)} to ` +
              `${shortDate(state.lastScan.to)}.`
            : `Signed in to Gmail as ${state.account}. Pick a range and scan.`}
      </p>
    </section>
  );
}

function sourceStatus(source: SourceInfo, statements: StatementInfo[]) {
  const mine = statements.filter((s) => s.source === source.address && s.status !== 'skipped');
  if (!source.enabled) return { tone: 'muted', text: 'Switched off' };
  if (mine.some((s) => s.status === 'wrong_password'))
    return { tone: 'bad', text: 'Wrong password' };
  if (mine.some((s) => s.status === 'needs_password'))
    return { tone: 'warn', text: 'Needs password' };
  if (mine.some((s) => s.status === 'error')) return { tone: 'bad', text: 'Could not read' };
  if (mine.some((s) => s.status === 'unsupported')) return { tone: 'warn', text: 'No parser yet' };
  if (mine.some((s) => s.check && !s.check.ok)) return { tone: 'bad', text: 'Does not add up' };
  const read = mine.filter((s) => s.status === 'parsed' || s.status === 'no_transactions');
  if (read.length) {
    const count = read.reduce((n, s) => n + s.transactionCount, 0);
    return { tone: 'good', text: `${count} transaction${count === 1 ? '' : 's'}` };
  }
  return { tone: 'muted', text: 'Not read yet' };
}

function Senders({
  state,
  busy,
  onSave,
}: {
  state: ExpenseState;
  busy: string | null;
  onSave: (
    address: string,
    update: Parameters<typeof expenseApi.updateSource>[1],
  ) => Promise<boolean>;
}) {
  const main = state.sources.filter((s) => s.enabled || s.looksLikeStatement);
  const others = state.sources.filter((s) => !s.enabled && !s.looksLikeStatement);
  const row = (s: SourceInfo) => (
    <SenderRow
      key={s.address}
      source={s}
      status={sourceStatus(s, state.statements)}
      busy={busy === `source:${s.address}`}
      disabled={!!busy}
      onSave={(update) => onSave(s.address, update)}
    />
  );

  return (
    <section className="exp-card">
      <h2>Senders</h2>
      <p className="exp-muted">
        Senders whose emails mention a statement are switched on. Save each one&apos;s PDF password
        (often based on your name, date of birth or customer ID; the bank&apos;s email usually
        says).
      </p>
      <ul className="exp-senders">{main.map(row)}</ul>
      {others.length > 0 && (
        <details className="exp-others">
          <summary>Other senders with PDF attachments ({others.length})</summary>
          <ul className="exp-senders">{others.map(row)}</ul>
        </details>
      )}
    </section>
  );
}

function SenderRow({
  source,
  status,
  busy,
  disabled,
  onSave,
}: {
  source: SourceInfo;
  status: { tone: string; text: string };
  busy: boolean;
  disabled: boolean;
  onSave: (update: Parameters<typeof expenseApi.updateSource>[1]) => Promise<boolean>;
}) {
  const [name, setName] = useState(source.name);
  const [kind, setKind] = useState<SourceKind>(source.kind);
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  useEffect(() => {
    setName(source.name);
    setKind(source.kind);
  }, [source.name, source.kind]);

  const id = source.address.replace(/[^a-z0-9]/gi, '-');
  const dirty = name.trim() !== source.name || kind !== source.kind || password !== '';
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onSave({ name, kind, ...(password ? { password } : {}) });
    if (ok) setPassword('');
  };

  return (
    <li className={`exp-sender ${source.enabled ? '' : 'is-off'}`}>
      <form onSubmit={save}>
        <div className="exp-sender-head">
          <label className="exp-switch">
            <input
              type="checkbox"
              checked={source.enabled}
              disabled={disabled}
              onChange={(e) => onSave({ enabled: e.target.checked })}
            />
            <span className="exp-sr">Read statements from {source.name}</span>
          </label>
          <div className="exp-sender-id">
            <label htmlFor={`${id}-name`} className="exp-sr">
              Name
            </label>
            <input
              id={`${id}-name`}
              className="exp-name"
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
            />
            <span className="exp-muted exp-small">
              {source.address} · {source.statementCount} PDF(s) · “{source.lastSubject}”
            </span>
            {source.statementCount > 1 && (
              <label className="exp-check">
                <input
                  type="checkbox"
                  checked={source.latestOnly}
                  disabled={disabled || !source.enabled}
                  onChange={(e) => onSave({ latestOnly: e.target.checked })}
                />
                Only read the latest statement
              </label>
            )}
          </div>
          <span className={`exp-chip exp-chip-${status.tone}`}>{status.text}</span>
        </div>

        <div className="exp-sender-fields">
          <label>
            Type
            <select value={kind} onChange={(e) => setKind(e.target.value as SourceKind)}>
              <option value="bank">{KIND_LABEL.bank}</option>
              <option value="credit_card">{KIND_LABEL.credit_card}</option>
            </select>
          </label>
          <label className="exp-grow">
            <span>
              PDF password {source.hasPassword && <span className="exp-muted">(saved)</span>}
            </span>
            <span className="exp-password">
              <input
                type={show ? 'text' : 'password'}
                value={password}
                autoComplete="new-password"
                placeholder={source.hasPassword ? 'Type a new one to replace it' : 'Password'}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="exp-btn exp-btn-small"
                onClick={() => setShow(!show)}
              >
                {show ? 'Hide' : 'Show'}
              </button>
            </span>
          </label>
          <div className="exp-sender-actions">
            {source.hasPassword && (
              <button
                type="button"
                className="exp-btn exp-btn-small"
                disabled={disabled}
                onClick={() => onSave({ password: '' })}
              >
                Remove password
              </button>
            )}
            <button type="submit" className="exp-btn exp-btn-primary" disabled={disabled || !dirty}>
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </form>
    </li>
  );
}

const STATUS_TEXT: Record<StatementInfo['status'], string> = {
  parsed: 'Read',
  no_transactions: 'No transactions this period',
  unsupported: 'No parser for this bank yet',
  needs_password: 'Needs password',
  wrong_password: 'Wrong password',
  not_downloaded: 'Not downloaded',
  skipped: 'Older, skipped',
  error: 'Could not read',
};

const read = (s: StatementInfo) => s.status === 'parsed' || s.status === 'no_transactions';

function Statements({ state }: { state: ExpenseState }) {
  const sources = new Map(state.sources.map((s) => [s.address, s]));
  const shown = state.statements.filter((s) => sources.get(s.source)?.enabled);
  if (!shown.length) return null;
  return (
    <section className="exp-card">
      <h2>Statements</h2>
      <p className="exp-muted">
        Each bank has its own parser. Check compares the parsed money out and in with the totals or
        balances printed on the statement itself.
      </p>
      <div className="exp-table-wrap">
        <table className="exp-table">
          <thead>
            <tr>
              <th scope="col">Received</th>
              <th scope="col">Sender</th>
              <th scope="col">File</th>
              <th scope="col">Status</th>
              <th scope="col" className="exp-num">
                Transactions
              </th>
              <th scope="col" className="exp-num">
                Out
              </th>
              <th scope="col" className="exp-num">
                In
              </th>
              <th scope="col">Check</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.id}>
                <td>{shortDate(s.receivedAt)}</td>
                <td>{sources.get(s.source)?.name ?? s.source}</td>
                <td className="exp-file" title={s.subject}>
                  {s.filename}
                </td>
                <td title={s.error ?? undefined}>
                  {STATUS_TEXT[s.status]}
                  {s.error ? `: ${s.error}` : ''}
                </td>
                <td className="exp-num">{s.status === 'parsed' ? s.transactionCount : '–'}</td>
                <td className="exp-num exp-nowrap">{read(s) ? money.format(s.moneyOut) : '–'}</td>
                <td className="exp-num exp-nowrap">{read(s) ? money.format(s.moneyIn) : '–'}</td>
                <td>
                  {s.check ? (
                    <span className={s.check.ok ? 'exp-in' : 'exp-out'}>
                      {s.check.ok ? '✓ ' : '✗ '}
                      {s.check.message}
                    </span>
                  ) : read(s) ? (
                    <span className="exp-muted">No totals printed to check against</span>
                  ) : (
                    '–'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Transactions({
  state,
  disabled,
  category,
  onCategoryFilter,
  onSetCategory,
}: {
  state: ExpenseState;
  disabled: boolean;
  category: CategoryId | 'all';
  onCategoryFilter: (category: CategoryId | 'all') => void;
  onSetCategory: (key: string, category: CategoryId | null) => void;
}) {
  const [source, setSource] = useState('all');
  const [direction, setDirection] = useState('all');
  const [query, setQuery] = useState('');
  const names = useMemo(
    () => new Map(state.sources.map((s) => [s.address, s.name])),
    [state.sources],
  );
  const withTxns = state.sources.filter((s) =>
    state.transactions.some((t) => t.source === s.address),
  );

  const q = query.trim().toLowerCase();
  const rows = state.transactions.filter(
    (t) =>
      (source === 'all' || t.source === source) &&
      (direction === 'all' || t.direction === direction) &&
      (category === 'all' || t.category === category) &&
      (!q || `${t.merchant} ${t.description}`.toLowerCase().includes(q)),
  );
  const out = rows.filter((t) => t.direction === 'debit').reduce((s, t) => s + t.amount, 0);
  const inn = rows.filter((t) => t.direction === 'credit').reduce((s, t) => s + t.amount, 0);

  return (
    <section className="exp-card" id="exp-transactions">
      <h2>Transactions</h2>
      <div className="exp-filters">
        <label>
          Category
          <select
            value={category}
            onChange={(e) => onCategoryFilter(e.target.value as CategoryId | 'all')}
          >
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sender
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="all">All senders</option>
            {withTxns.map((s) => (
              <option key={s.address} value={s.address}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Direction
          <select value={direction} onChange={(e) => setDirection(e.target.value)}>
            <option value="all">In and out</option>
            <option value="debit">Money out</option>
            <option value="credit">Money in</option>
          </select>
        </label>
        <label className="exp-grow">
          Search
          <input
            type="search"
            value={query}
            placeholder="e.g. Swiggy"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <p className="exp-muted" aria-live="polite">
        {rows.length} shown · out {money.format(out)} · in {money.format(inn)}
      </p>
      <div className="exp-table-wrap">
        <table className="exp-table">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Payee</th>
              <th scope="col">Category</th>
              <th scope="col">Sender</th>
              <th scope="col" className="exp-num">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.key}>
                <td className="exp-nowrap">{shortDate(t.date)}</td>
                <td>
                  {t.merchant}
                  <span className="exp-muted exp-small exp-block">{t.description}</span>
                </td>
                <td title={t.categoryBy}>
                  <CategorySelect
                    label={`Category for ${t.merchant} on ${shortDate(t.date)}`}
                    value={t.category}
                    automatic={t.categoryBy !== 'Picked by you'}
                    disabled={disabled}
                    onChange={(c) => onSetCategory(t.key, c)}
                  />
                  <span className="exp-muted exp-small exp-block">{t.categoryBy}</span>
                </td>
                <td className="exp-nowrap">{names.get(t.source) ?? t.source}</td>
                <td
                  className={`exp-num exp-nowrap ${t.direction === 'debit' ? 'exp-out' : 'exp-in'}`}
                >
                  {t.direction === 'debit' ? '−' : '+'}
                  {money.format(t.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
