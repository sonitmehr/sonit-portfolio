import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiUnavailable, expenseApi } from '../../expense/api';
import type { ExpenseState, SourceInfo, SourceKind, StatementInfo } from '../../expense/types';
import type { CategoryId } from '../../expense/categories';
import { money, shortDate } from './format';
import { OnlineCard, OnlineView } from './Online';
import Budget from './Budget';
import MonthPicker from './MonthPicker';
import { useMonth } from './useMonth';
import Spending from './Spending';
import Transactions from './Transactions';
import './ExpenseTracker.css';

const day = (d: Date) => {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};

const KIND_LABEL: Record<SourceKind, string> = { bank: 'Bank account', credit_card: 'Credit card' };

const NO_TRANSACTIONS: ExpenseState['transactions'] = [];

type Load =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; state: ExpenseState };

export default function ExpenseTracker() {
  const [load, setLoad] = useState<Load>(
    // The local server only exists in development; the live site shows the online copy.
    import.meta.env.DEV ? { kind: 'loading' } : { kind: 'unavailable' },
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | 'all'>('all');

  const { month, months, setMonth, shown } = useMonth(
    load.kind === 'ready' ? load.state.transactions : NO_TRANSACTIONS,
  );
  const pickCategory = (category: CategoryId) => {
    setCategoryFilter(category);
    document.getElementById('exp-transactions')?.scrollIntoView({ behavior: 'smooth' });
  };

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
    if (import.meta.env.DEV) run(null, expenseApi.state);
  }, [run]);

  if (load.kind === 'loading') return <p className="exp-muted">Loading…</p>;
  if (load.kind === 'unavailable') return <OnlineView />;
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
        <code>.data/expense/</code>, except the copy you choose to save online.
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

      {state.transactions.length > 0 && <OnlineCard state={state} />}

      {state.transactions.length > 0 && (
        <>
          <MonthPicker month={month} months={months} onChange={setMonth} />
          <Budget transactions={state.transactions} month={month} onPickCategory={pickCategory} />
        </>
      )}

      {state.transactions.length > 0 && (
        <Spending
          transactions={shown}
          settings={state.categorySettings}
          disabled={!!busy}
          onPickCategory={pickCategory}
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
          sources={state.sources}
          transactions={shown}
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
                Only read the latest statement (months already read are kept)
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
