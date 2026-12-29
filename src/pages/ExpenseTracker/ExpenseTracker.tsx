import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiUnavailable, expenseApi } from '../../expense/api';
import type { ExpenseState, SourceInfo, SourceKind, StatementInfo } from '../../expense/types';
import type { CategoryId } from '../../expense/categories';
import { plural } from '../../utils';
import { SelectField, TextField } from '../Admin/fields';
import Loading from '../Admin/Loading';
import Switch from '../Admin/Switch';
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

const KINDS: [SourceKind, string][] = [
  ['bank', 'Bank account'],
  ['credit_card', 'Credit card'],
];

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

  if (load.kind === 'loading') return <Loading failed={false} />;
  if (load.kind === 'unavailable') return <OnlineView />;
  if (load.kind === 'error') {
    return (
      <p className="md md-message is-failed" role="alert">
        {load.message}
      </p>
    );
  }

  const { state } = load;
  return (
    <div className="md md-stack">
      <p className="md-note">
        Reads bank and credit card statements from your Gmail, unlocks them with the passwords you
        save here, and lists the transactions. Everything stays on this computer in{' '}
        <code>.data/expense/</code>, except the copy you choose to save online.
      </p>

      {notice && (
        <p className="md-message is-failed" role="alert">
          {notice}
        </p>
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
    <section className="md-card">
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
      <p className="md-note">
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
    <section className="md-card">
      <h2>Scan mail</h2>
      <form className="md-form" onSubmit={submit}>
        <div className="md-pair exp-scan">
          <TextField label="From" type="date" value={from} max={to} onChange={setFrom} required />
          <TextField label="To" type="date" value={to} min={from} onChange={setTo} required />
        </div>
        <div className="md-actions">
          <button type="submit" className="md-btn is-filled" disabled={!!busy}>
            {busy === 'scan' ? 'Scanning…' : 'Scan mailbox'}
          </button>
          {state.statements.length > 0 && (
            <button type="button" className="md-btn" disabled={!!busy} onClick={onReprocess}>
              {busy === 'reprocess' ? 'Reading…' : 'Re-read statements'}
            </button>
          )}
        </div>
      </form>
      <p className="md-note" aria-live="polite">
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
  if (!source.enabled) return { text: 'Switched off' };
  if (mine.some((s) => s.status === 'wrong_password'))
    return { failed: true, text: 'Wrong password' };
  if (mine.some((s) => s.status === 'needs_password'))
    return { failed: true, text: 'Needs password' };
  if (mine.some((s) => s.status === 'error')) return { failed: true, text: 'Could not read' };
  if (mine.some((s) => s.status === 'unsupported')) return { failed: true, text: 'No parser yet' };
  if (mine.some((s) => s.check && !s.check.ok)) return { failed: true, text: 'Does not add up' };
  const read = mine.filter((s) => s.status === 'parsed' || s.status === 'no_transactions');
  if (read.length) {
    const count = read.reduce((n, s) => n + s.transactionCount, 0);
    return { text: plural(count, 'transaction') };
  }
  return { text: 'Not read yet' };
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
    <section className="md-card">
      <h2>Senders</h2>
      <p className="md-note">
        Senders whose emails mention a statement are switched on. Save each one&apos;s PDF password
        (often based on your name, date of birth or customer ID; the bank&apos;s email usually
        says).
      </p>
      <ul className="exp-senders">{main.map(row)}</ul>
      {others.length > 0 && (
        <details className="md-more">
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
  status: { failed?: boolean; text: string };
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

  const dirty = name.trim() !== source.name || kind !== source.kind || password !== '';
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onSave({ name, kind, ...(password ? { password } : {}) });
    if (ok) setPassword('');
  };

  return (
    <li>
      <form className="md-form" onSubmit={save}>
        <Switch
          checked={source.enabled}
          disabled={disabled}
          onChange={(enabled) => onSave({ enabled })}
          note={`${source.address}, ${plural(source.statementCount, 'PDF')}, “${source.lastSubject}”`}
        >
          {source.name}
          <span className={status.failed ? 'exp-over' : 'md-note'}> ({status.text})</span>
        </Switch>
        {source.statementCount > 1 && (
          <label className="md-check">
            <input
              type="checkbox"
              checked={source.latestOnly}
              disabled={disabled || !source.enabled}
              onChange={(e) => onSave({ latestOnly: e.target.checked })}
            />
            Only read the latest statement (months already read are kept)
          </label>
        )}
        <div className="md-pair">
          <TextField label="Name" value={name} onChange={setName} maxLength={80} />
          <SelectField label="Type" value={kind} onChange={setKind} options={KINDS} />
        </div>
        <div className="exp-password">
          <TextField
            label={source.hasPassword ? 'PDF password (saved)' : 'PDF password'}
            type={show ? 'text' : 'password'}
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            placeholder={source.hasPassword ? 'Type a new one to replace it' : ''}
          />
          <button type="button" className="md-btn" onClick={() => setShow(!show)}>
            {show ? 'Hide' : 'Show'}
          </button>
        </div>
        <div className="md-actions">
          <button type="submit" className="md-btn is-tonal" disabled={disabled || !dirty}>
            {busy ? 'Saving…' : 'Save'}
          </button>
          {source.hasPassword && (
            <button
              type="button"
              className="md-btn"
              disabled={disabled}
              onClick={() => onSave({ password: '' })}
            >
              Remove password
            </button>
          )}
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
    <section className="md-card">
      <h2>Statements</h2>
      <p className="md-note">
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
                    <span className={s.check.ok ? undefined : 'exp-over'}>{s.check.message}</span>
                  ) : read(s) ? (
                    <span className="md-note">No totals printed to check against</span>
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
