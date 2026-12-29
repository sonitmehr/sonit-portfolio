import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CATEGORIES, categoryLabel, type CategoryId } from '../../expense/categories';
import { onlineBudget } from '../../expense/online';
import { currentMonth, monthOf, monthsOf, spendByCategory } from '../../expense/totals';
import type { Budget as BudgetData, OnlineTransaction } from '../../expense/types';
import { TextField } from '../Admin/fields';
import { monthLabel, wholeMoney } from './format';

const SPEND_CATEGORIES = CATEGORIES.filter((c) => c.kind === 'spend');
/** From this share of the limit on, it says that only little is left. */
const NEARLY = 0.9;

type Limits = BudgetData['limits'];
type Load =
  { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; limits: Limits };

const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));
const sum = (values: Iterable<number>) => [...values].reduce((s, v) => s + v, 0);

const isOver = (limit: number, spent: number) => Math.round(spent) > limit;

/** "₹3,000 left", "only ₹300 left", "₹500 over" or "all used". */
function Left({ limit, spent }: { limit: number; spent: number }) {
  const left = Math.round(limit - spent);
  if (left === 0) return <span>all used</span>;
  if (left < 0) return <span className="exp-over">{wholeMoney.format(-left)} over</span>;
  return (
    <span>
      {spent >= limit * NEARLY && 'only '}
      {wholeMoney.format(left)} left
    </span>
  );
}

/** Average spending per finished month, rounded up to the next ₹100. */
function suggestLimits(transactions: OnlineTransaction[]): Limits {
  const all = monthsOf(transactions);
  const finished = all.filter((m) => m < currentMonth());
  const months = finished.length ? finished : all;
  const spent = spendByCategory(transactions.filter((t) => months.includes(monthOf(t.date))));
  const limits: Limits = {};
  for (const [category, total] of spent) {
    if (total > 0) limits[category] = Math.ceil(total / months.length / 100) * 100;
  }
  return limits;
}

export default function Budget({
  transactions,
  month,
  onPickCategory,
}: {
  /** Every month's transactions. */
  transactions: OnlineTransaction[];
  /** YYYY-MM, or "all". */
  month: string;
  onPickCategory: (category: CategoryId) => void;
}) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [editing, setEditing] = useState(false);
  const reload = useCallback(async () => {
    setLoad({ kind: 'loading' });
    try {
      setLoad({ kind: 'ready', limits: await onlineBudget.load() });
    } catch (err) {
      setLoad({ kind: 'error', message: messageOf(err) });
    }
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);

  const limits = load.kind === 'ready' ? load.limits : {};
  const hasBudget = Object.keys(limits).length > 0;

  return (
    <section className="md-card" aria-labelledby="exp-budget-title">
      <div className="md-head">
        <h2 id="exp-budget-title">
          {month === 'all' ? 'Budget by month' : `Budget for ${monthLabel(month)}`}
        </h2>
        {hasBudget && !editing && (
          <button type="button" className="md-btn" onClick={() => setEditing(true)}>
            Edit budget
          </button>
        )}
      </div>

      {load.kind === 'loading' && <p className="md-note">Loading your budget…</p>}
      {load.kind === 'error' && (
        <>
          <p className="md-message is-failed" role="alert">
            {load.message}
          </p>
          <div className="md-actions">
            <button type="button" className="md-btn" onClick={reload}>
              Try again
            </button>
          </div>
        </>
      )}
      {load.kind === 'ready' &&
        (editing ? (
          <BudgetForm
            limits={limits}
            transactions={transactions}
            onCancel={() => setEditing(false)}
            onSaved={(saved) => {
              setLoad({ kind: 'ready', limits: saved });
              setEditing(false);
            }}
          />
        ) : !hasBudget ? (
          <>
            <p className="md-note">
              Set a monthly limit for each category. Your statements fill in what you spent.
            </p>
            <div className="md-actions">
              <button type="button" className="md-btn is-tonal" onClick={() => setEditing(true)}>
                Set up a budget
              </button>
            </div>
          </>
        ) : month === 'all' ? (
          <ByMonth limits={limits} transactions={transactions} />
        ) : (
          <OneMonth
            limits={limits}
            month={month}
            transactions={transactions.filter((t) => monthOf(t.date) === month)}
            onPickCategory={onPickCategory}
          />
        ))}
    </section>
  );
}

function OneMonth({
  limits,
  month,
  transactions,
  onPickCategory,
}: {
  limits: Limits;
  month: string;
  transactions: OnlineTransaction[];
  onPickCategory: (category: CategoryId) => void;
}) {
  const spent = spendByCategory(transactions);
  const total = sum(Object.values(limits));
  const totalSpent = sum(spent.values());
  const rows = SPEND_CATEGORIES.flatMap(({ id }) => {
    const limit = limits[id];
    return limit ? [{ id, limit, spent: Math.max(spent.get(id) ?? 0, 0) }] : [];
  }).sort((a, b) => b.spent / b.limit - a.spent / a.limit);
  const noLimit = [...spent]
    .filter(([id, amount]) => !limits[id] && amount > 0.005)
    .sort((a, b) => b[1] - a[1]);
  const left = Math.round(total - totalSpent);

  return (
    <>
      {month >= currentMonth() && (
        <p className="md-note">
          This month is still running. Most of its spending shows up when the statements arrive next
          month.
        </p>
      )}
      <dl className="md-numbers">
        <div>
          <dt>Budget</dt>
          <dd>{wholeMoney.format(total)}</dd>
        </div>
        <div>
          <dt>Spent</dt>
          <dd>{wholeMoney.format(totalSpent)}</dd>
        </div>
        <div>
          <dt>{left < 0 ? 'Over budget' : 'Left'}</dt>
          <dd className={left < 0 ? 'exp-over' : undefined}>{wholeMoney.format(Math.abs(left))}</dd>
        </div>
      </dl>
      <ul className="md-list">
        {rows.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              className="md-row md-hover exp-row"
              onClick={() => onPickCategory(r.id)}
            >
              <span className="md-row-title">{categoryLabel(r.id)}</span>
              <Left limit={r.limit} spent={r.spent} />
              <progress
                className={`md-progress ${isOver(r.limit, r.spent) ? 'is-over' : ''}`}
                value={Math.min(r.spent, r.limit)}
                max={r.limit}
                aria-hidden
              />
              <span className="md-note">
                {wholeMoney.format(r.spent)} of {wholeMoney.format(r.limit)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {noLimit.length > 0 && (
        <div>
          <h3>Spending without a limit</h3>
          <p className="md-note">Counted in Spent above.</p>
          <ul className="md-list">
            {noLimit.map(([id, amount]) => (
              <li key={id}>
                <button
                  type="button"
                  className="md-row md-hover exp-row"
                  onClick={() => onPickCategory(id)}
                >
                  <span className="md-row-title">{categoryLabel(id)}</span>
                  <span>{wholeMoney.format(amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function ByMonth({ limits, transactions }: { limits: Limits; transactions: OnlineTransaction[] }) {
  const total = sum(Object.values(limits));
  return (
    <div className="exp-table-wrap">
      <table className="exp-table">
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col" className="exp-num">
              Budget
            </th>
            <th scope="col" className="exp-num">
              Spent
            </th>
            <th scope="col" className="exp-num">
              Result
            </th>
          </tr>
        </thead>
        <tbody>
          {monthsOf(transactions).map((m) => {
            const spent = sum(
              spendByCategory(transactions.filter((t) => monthOf(t.date) === m)).values(),
            );
            return (
              <tr key={m}>
                <td>
                  {monthLabel(m)}
                  {m >= currentMonth() ? ' (still running)' : ''}
                </td>
                <td className="exp-num">{wholeMoney.format(total)}</td>
                <td className="exp-num">{wholeMoney.format(spent)}</td>
                <td className="exp-num">
                  <Left limit={total} spent={spent} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function BudgetForm({
  limits,
  transactions,
  onCancel,
  onSaved,
}: {
  limits: Limits;
  transactions: OnlineTransaction[];
  onCancel: () => void;
  onSaved: (limits: Limits) => void;
}) {
  const [values, setValues] = useState<Partial<Record<CategoryId, string>>>(() =>
    Object.fromEntries(Object.entries(limits).map(([id, limit]) => [id, String(limit)])),
  );
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const suggested = suggestLimits(transactions);
  const total = sum(Object.values(values).map((v) => Number(v) || 0));

  const fill = () =>
    setValues((current) => {
      const next = { ...current };
      for (const { id } of SPEND_CATEGORIES) {
        if (!next[id] && suggested[id]) next[id] = String(suggested[id]);
      }
      return next;
    });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const next: Limits = {};
    for (const { id } of SPEND_CATEGORIES) {
      const limit = Number(values[id]);
      if (limit > 0) next[id] = limit;
    }
    setBusy(true);
    setFailed(null);
    try {
      await onlineBudget.save(next);
      onSaved(next);
    } catch (err) {
      setFailed(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <form className="md-form" onSubmit={save}>
      <p className="md-note">
        Limits in rupees per month, used for every month. Leave a category empty for no limit.
        &ldquo;Fill from my spending&rdquo; puts your monthly average in the empty ones; lower any
        that include a one-off payment.
      </p>
      <div className="exp-budget-fields">
        {SPEND_CATEGORIES.map(({ id, label }) => (
          <TextField
            key={id}
            label={label}
            type="number"
            inputMode="numeric"
            min={0}
            max={100000000}
            step={1}
            value={values[id] ?? ''}
            placeholder={suggested[id] ? `about ${suggested[id]}` : 'No limit'}
            onChange={(value) => setValues({ ...values, [id]: value })}
          />
        ))}
      </div>
      <p aria-live="polite">Total {wholeMoney.format(total)} a month</p>
      {failed && (
        <p className="md-message is-failed" role="alert">
          {failed}
        </p>
      )}
      <div className="md-actions">
        <button type="submit" className="md-btn is-filled" disabled={busy}>
          {busy ? 'Saving…' : 'Save budget'}
        </button>
        <button type="button" className="md-btn" disabled={busy} onClick={fill}>
          Fill from my spending
        </button>
        <button type="button" className="md-btn" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
