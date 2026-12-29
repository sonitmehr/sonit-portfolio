import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CategoryId } from '../../expense/categories';
import { onlineCopy, sameCopy, toOnlineCopy } from '../../expense/online';
import type { ExpenseState, OnlineCopy, OnlineTransaction } from '../../expense/types';
import Loading from '../Admin/Loading';
import { dateTime } from './format';
import Budget from './Budget';
import MonthPicker from './MonthPicker';
import { useMonth } from './useMonth';
import Spending from './Spending';
import Transactions from './Transactions';

type Online =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; copy: OnlineCopy | null };

const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));

const NO_TRANSACTIONS: OnlineTransaction[] = [];

function useOnlineCopy() {
  const [online, setOnline] = useState<Online>({ kind: 'loading' });
  const reload = useCallback(async () => {
    setOnline({ kind: 'loading' });
    try {
      setOnline({ kind: 'ready', copy: await onlineCopy.load() });
    } catch (err) {
      setOnline({ kind: 'error', message: messageOf(err) });
    }
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);
  return { online, setOnline, reload };
}

/** On the local page: saves the current results to the live site, or removes them. */
export function OnlineCard({ state }: { state: ExpenseState }) {
  const { online, setOnline, reload } = useOnlineCopy();
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const current = useMemo(() => toOnlineCopy(state), [state]);
  const saved = online.kind === 'ready' ? online.copy : null;
  const upToDate = saved !== null && sameCopy(saved, current);

  const act = async (label: 'save' | 'remove', job: () => Promise<OnlineCopy | null>) => {
    setBusy(label);
    setFailed(null);
    try {
      setOnline({ kind: 'ready', copy: await job() });
    } catch (err) {
      setFailed(messageOf(err));
    } finally {
      setBusy(null);
    }
  };
  const save = () =>
    act('save', async () => {
      const copy = { ...current, savedAt: new Date().toISOString() };
      await onlineCopy.save(copy);
      return copy;
    });
  const remove = () => {
    if (!window.confirm('Remove the online copy? Your data on this computer stays.')) return;
    act('remove', async () => {
      await onlineCopy.remove();
      return null;
    });
  };

  let status = 'Checking the live site…';
  if (online.kind === 'error') status = online.message;
  else if (online.kind === 'ready') {
    if (!saved) status = 'Nothing is saved online yet.';
    else if (upToDate) status = `Up to date. Saved ${dateTime(saved.savedAt)}.`;
    else status = `Out of date. Last saved ${dateTime(saved.savedAt)}.`;
  }

  return (
    <section className="md-card">
      <h2>View on the live site</h2>
      <p className="md-note">
        Saves the transactions and categories below to your live site&apos;s database, where only
        your admin login can read them. Passwords, PDFs, balances and full account or reference
        numbers stay on this computer.
      </p>
      <div className="md-actions">
        <button
          type="button"
          className="md-btn is-filled"
          disabled={!!busy || online.kind !== 'ready' || upToDate}
          onClick={save}
        >
          {busy === 'save' ? 'Saving…' : 'Save online'}
        </button>
        {saved && (
          <button type="button" className="md-btn" disabled={!!busy} onClick={remove}>
            {busy === 'remove' ? 'Removing…' : 'Remove online copy'}
          </button>
        )}
        {online.kind === 'error' && (
          <button type="button" className="md-btn" onClick={reload}>
            Try again
          </button>
        )}
        <span className="md-note" role="status">
          {status}
        </span>
      </div>
      {failed && (
        <p className="md-message is-failed" role="alert">
          {failed}
        </p>
      )}
    </section>
  );
}

/** The whole page on the live site: the last saved copy, read-only, and the budget. */
export function OnlineView() {
  const { online, reload } = useOnlineCopy();
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const { month, months, setMonth, shown } = useMonth(
    (online.kind === 'ready' && online.copy?.transactions) || NO_TRANSACTIONS,
  );
  const pickCategory = (picked: CategoryId) => {
    setCategory(picked);
    document.getElementById('exp-transactions')?.scrollIntoView({ behavior: 'smooth' });
  };

  if (online.kind === 'loading') return <Loading failed={false} />;
  if (online.kind === 'error') {
    return (
      <div className="md md-stack">
        <p className="md-message is-failed" role="alert">
          {online.message}
        </p>
        <div className="md-actions">
          <button type="button" className="md-btn" onClick={reload}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  const { copy } = online;
  if (!copy) {
    return (
      <section className="md md-card">
        <h2>Nothing saved online yet</h2>
        <p className="md-note">
          Statements are read on your own computer. Start it there with <code>npm run dev</code>,
          open <code>http://localhost:5173/expense-tracker</code>, scan your mail, then press
          &ldquo;Save online&rdquo;.
        </p>
      </section>
    );
  }
  return (
    <div className="md md-stack">
      <p className="md-note">
        Saved from your computer on {dateTime(copy.savedAt)}. To scan new statements or change
        categories, open the tracker on your computer and save again. You can edit the budget here.
      </p>
      <MonthPicker month={month} months={months} onChange={setMonth} />
      <Budget transactions={copy.transactions} month={month} onPickCategory={pickCategory} />
      <Spending transactions={shown} onPickCategory={pickCategory} />
      <Transactions
        sources={copy.sources}
        transactions={shown}
        category={category}
        onCategoryFilter={setCategory}
      />
    </div>
  );
}
