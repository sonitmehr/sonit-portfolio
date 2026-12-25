import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CATEGORIES, categoryLabel, type CategoryId } from '../../expense/categories';
import { onlineBudget } from '../../expense/online';
import { currentMonth, monthOf, monthsOf, spendByCategory } from '../../expense/totals';
import type { Budget as BudgetData, OnlineTransaction } from '../../expense/types';
import { monthLabel, wholeMoney } from './format';

const SPEND_CATEGORIES = CATEGORIES.filter((c) => c.kind === 'spend');
/** From this share of the limit on, a category is shown as nearly used up. */
const NEARLY = 0.9;

type Limits = BudgetData['limits'];
type Load =
  { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; limits: Limits };

const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));
const sum = (values: Iterable<number>) => [...values].reduce((s, v) => s + v, 0);

/** "₹300 left", "₹500 over" or "all used". */
function leftText(limit: number, spent: number) {
  const left = Math.round(limit - spent);
  if (left === 0) return 'all used';
  return left > 0 ? `${wholeMoney.format(left)} left` : `${wholeMoney.format(-left)} over`;
}
const tone = (limit: number, spent: number) =>
  Math.round(spent) > limit ? 'over' : spent >= limit * NEARLY ? 'near' : 'ok';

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
    <section className="exp-card" aria-labelledby="exp-budget-title">
      <div className="exp-head">
        <h2 id="exp-budget-title">
          {month === 'all' ? 'Budget by month' : `Budget for ${monthLabel(month)}`}
        </h2>
        {hasBudget && !editing && (
          <button type="button" className="exp-btn exp-btn-small" onClick={() => setEditing(true)}>
            Edit budget
          </button>
        )}
      </div>

      {load.kind === 'loading' && <p className="exp-muted">Loading your budget…</p>}
      {load.kind === 'error' && (
        <>
          <div className="exp-banner exp-banner-error" role="alert">
            {load.message}
          </div>
          <div>
            <button type="button" className="exp-btn" onClick={reload}>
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
            <p className="exp-muted">
              Set a monthly limit for each category. Your statements fill in what you spent.
            </p>
            <div>
              <button
                type="button"
                className="exp-btn exp-btn-primary"
                onClick={() => setEditing(true)}
              >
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
        <p className="exp-muted">
          This month is still running. Most of its spending shows up when the statements arrive next
          month.
        </p>
      )}
      <div className="exp-tiles" role="list" aria-label="Budget totals">
        <div className="exp-tile" role="listitem">
          <span>Budget</span>
          <strong>{wholeMoney.format(total)}</strong>
        </div>
        <div className="exp-tile" role="listitem">
          <span>Spent</span>
          <strong>{wholeMoney.format(totalSpent)}</strong>
        </div>
        <div className="exp-tile" role="listitem">
          <span>{left < 0 ? 'Over budget' : 'Left'}</span>
          <strong className={left < 0 ? 'exp-out' : undefined}>
            {wholeMoney.format(Math.abs(left))}
          </strong>
        </div>
      </div>
      <ul className="exp-budget-rows">
        {rows.map((r) => (
          <li key={r.id}>
            <button type="button" className="exp-link" onClick={() => onPickCategory(r.id)}>
              {categoryLabel(r.id)}
            </button>
            <span className={`exp-budget-left is-${tone(r.limit, r.spent)}`}>
              {leftText(r.limit, r.spent)}
            </span>
            <span className="exp-meter" aria-hidden="true">
              <span
                className={`is-${tone(r.limit, r.spent)}`}
                style={{ width: `${Math.min((r.spent / r.limit) * 100, 100)}%` }}
              />
            </span>
            <span className="exp-muted exp-small">
              {wholeMoney.format(r.spent)} of {wholeMoney.format(r.limit)}
            </span>
          </li>
        ))}
      </ul>
      {noLimit.length > 0 && (
        <div>
          <h3>Spending without a limit</h3>
          <ul className="exp-plain-list">
            {noLimit.map(([id, amount]) => (
              <li key={id}>
                <button type="button" className="exp-link" onClick={() => onPickCategory(id)}>
                  {categoryLabel(id)}
                </button>
                <span className="exp-num">{wholeMoney.format(amount)}</span>
              </li>
            ))}
          </ul>
          <p className="exp-muted exp-small">Counted in Spent above.</p>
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
                  <span className={`exp-budget-left is-${tone(total, spent)}`}>
                    {leftText(total, spent)}
                  </span>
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
    <form className="exp-budget-form" onSubmit={save}>
      <p className="exp-muted">
        Limits in rupees per month, used for every month. Leave a category empty for no limit.
        &ldquo;Fill from my spending&rdquo; puts your monthly average in the empty ones; lower any
        that include a one-off payment.
      </p>
      <div className="exp-budget-fields">
        {SPEND_CATEGORIES.map(({ id, label }) => (
          <label key={id}>
            {label}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={100000000}
              step={1}
              value={values[id] ?? ''}
              placeholder={suggested[id] ? `about ${suggested[id]}` : 'No limit'}
              onChange={(e) => setValues({ ...values, [id]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <div className="exp-online">
        <button type="submit" className="exp-btn exp-btn-primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save budget'}
        </button>
        <button type="button" className="exp-btn" disabled={busy} onClick={fill}>
          Fill from my spending
        </button>
        <button type="button" className="exp-btn" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
        <span className="exp-muted" aria-live="polite">
          Total {wholeMoney.format(total)} a month
        </span>
      </div>
      {failed && (
        <div className="exp-banner exp-banner-error" role="alert">
          {failed}
        </div>
      )}
    </form>
  );
}
