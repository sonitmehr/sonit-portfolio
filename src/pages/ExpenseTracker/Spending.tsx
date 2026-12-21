import { useState, type FormEvent } from 'react';
import { CATEGORIES, categoryKind, categoryLabel, type CategoryId } from '../../expense/categories';
import type { CategorySettings, OnlineTransaction } from '../../expense/types';
import { money } from './format';

const wholeMoney = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const percent = new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 });
const shareText = (n: number) => (n > 0 && n < 0.001 ? 'under 0.1%' : percent.format(n));
const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** Money out minus money in, for one group of transactions. */
const netOut = (txns: OnlineTransaction[]) =>
  txns.reduce((s, t) => s + (t.direction === 'debit' ? t.amount : -t.amount), 0);

function groupBy<K>(txns: OnlineTransaction[], key: (t: OnlineTransaction) => K) {
  const map = new Map<K, OnlineTransaction[]>();
  for (const t of txns) map.set(key(t), [...(map.get(key(t)) ?? []), t]);
  return map;
}

interface Props {
  transactions: OnlineTransaction[];
  onPickCategory: (category: CategoryId) => void;
  disabled?: boolean;
  /** These three are left out on the live site, where everything is read-only. */
  settings?: CategorySettings;
  onSetMerchant?: (merchant: string, category: CategoryId | null) => void;
  onSetSelfNames?: (names: string[]) => Promise<boolean>;
}

export default function Spending({
  transactions: txns,
  onPickCategory,
  disabled = false,
  settings,
  onSetMerchant,
  onSetSelfNames,
}: Props) {
  const byCategory = groupBy(txns, (t) => t.category);
  const kindTotal = (kind: 'spend' | 'invest' | 'transfer') =>
    [...byCategory]
      .filter(([c]) => categoryKind(c) === kind)
      .reduce((s, [, l]) => s + netOut(l), 0);
  const spent = kindTotal('spend');
  const invested = kindTotal('invest');
  const income = -[...byCategory]
    .filter(([c]) => categoryKind(c) === 'income')
    .reduce((s, [, l]) => s + netOut(l), 0);
  const moved = txns
    .filter((t) => categoryKind(t.category) === 'transfer' && t.direction === 'debit')
    .reduce((s, t) => s + t.amount, 0);

  const dates = txns.map((t) => t.date).sort();
  const spendRows = [...byCategory]
    .filter(([c]) => categoryKind(c) === 'spend')
    .map(([category, list]) => ({ category, list, total: netOut(list) }))
    .filter((r) => r.total > 0.005)
    .sort((a, b) => b.total - a.total);
  const max = spendRows[0]?.total ?? 0;

  const notSpending = [...byCategory]
    .filter(([c]) => categoryKind(c) === 'invest' || categoryKind(c) === 'transfer')
    .map(([category, list]) => ({
      category,
      list,
      // Investments: net of any redemptions. Transfers: what left your accounts.
      total:
        categoryKind(category) === 'invest'
          ? netOut(list)
          : list.filter((t) => t.direction === 'debit').reduce((s, t) => s + t.amount, 0),
    }))
    .filter((r) => r.total > 0.005)
    .sort((a, b) => b.total - a.total);

  const payees = [
    ...groupBy(
      txns.filter((t) => categoryKind(t.category) === 'spend' && t.direction === 'debit'),
      (t) => t.merchant,
    ),
  ]
    .map(([merchant, list]) => ({ merchant, list, total: netOut(list) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 12);

  return (
    <section className="exp-card" aria-labelledby="exp-spending-title">
      <div>
        <h2 id="exp-spending-title">Where your money goes</h2>
        {dates.length > 0 && (
          <p className="exp-muted">
            {txns.length} transactions from {shortDate(dates[0])} to {shortDate(dates.at(-1)!)} (the
            latest statement of each account). Money moved between your own accounts and credit card
            bill payments are left out of spending.
          </p>
        )}
      </div>

      <div className="exp-tiles" role="list" aria-label="Totals">
        <Tile label="Spent" value={spent} hint="Everything in the spending categories below" />
        <Tile label="Invested" value={invested} hint="Stocks, mutual funds, digital gold" />
        <Tile label="Money in" value={income} hint="Salary, interest, refunds, money received" />
        <Tile
          label="Moved, not spent"
          value={moved}
          hint="Sent to your other accounts or to pay card bills"
        />
      </div>

      <div className="exp-split">
        <div>
          <h3>Spending by category</h3>
          {spendRows.length === 0 ? (
            <p className="exp-muted">No spending in these statements.</p>
          ) : (
            <ol className="exp-bars">
              {spendRows.map((r) => {
                const share = spent > 0 ? r.total / spent : 0;
                const detail = `${r.list.length} transaction${r.list.length === 1 ? '' : 's'} · ${shareText(share)} of spending`;
                return (
                  <li key={r.category}>
                    <button
                      type="button"
                      className="exp-bar-row"
                      onClick={() => onPickCategory(r.category)}
                      aria-label={`${categoryLabel(r.category)}: ${money.format(r.total)}, ${detail}. Show these transactions.`}
                    >
                      <span className="exp-bar-name">
                        {categoryLabel(r.category)}
                        <span className="exp-muted exp-small">{detail}</span>
                      </span>
                      <span className="exp-bar-track" aria-hidden="true">
                        <span
                          className="exp-bar"
                          style={{ width: `${Math.max((r.total / max) * 100, 1)}%` }}
                        />
                      </span>
                      <span className="exp-bar-value">{wholeMoney.format(r.total)}</span>
                      <span className="exp-tip" aria-hidden="true">
                        <strong>{money.format(r.total)}</strong>
                        <span>{categoryLabel(r.category)}</span>
                        <span>{detail}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="exp-muted exp-small">Pick a category to see its transactions below.</p>

          {notSpending.length > 0 && (
            <>
              <h3>Not counted as spending</h3>
              <ul className="exp-plain-list">
                {notSpending.map((r) => (
                  <li key={r.category}>
                    <button
                      type="button"
                      className="exp-link"
                      onClick={() => onPickCategory(r.category)}
                    >
                      {categoryLabel(r.category)}
                    </button>
                    <span className="exp-muted exp-small">
                      {r.list.length} transaction{r.list.length === 1 ? '' : 's'}
                    </span>
                    <span className="exp-num">{money.format(Math.abs(r.total))}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div>
          <h3>Top places you paid</h3>
          {onSetMerchant && (
            <p className="exp-muted exp-small">
              Change a category here and every payment to that payee follows it.
            </p>
          )}
          <div className="exp-table-wrap">
            <table className="exp-table">
              <thead>
                <tr>
                  <th scope="col">Payee</th>
                  <th scope="col">Category</th>
                  <th scope="col" className="exp-num">
                    Spent
                  </th>
                </tr>
              </thead>
              <tbody>
                {payees.map((p) => {
                  const rule = settings?.merchantRules[p.merchant.toUpperCase()];
                  return (
                    <tr key={p.merchant}>
                      <td>
                        {p.merchant}
                        <span className="exp-muted exp-small exp-block">
                          {p.list.length} payment{p.list.length === 1 ? '' : 's'}
                        </span>
                      </td>
                      <td>
                        {onSetMerchant ? (
                          <CategorySelect
                            label={`Category for ${p.merchant}`}
                            value={rule ?? p.list[0].category}
                            automatic={!rule}
                            disabled={disabled}
                            onChange={(c) => onSetMerchant(p.merchant, c)}
                          />
                        ) : (
                          categoryLabel(p.list[0].category)
                        )}
                      </td>
                      <td className="exp-num exp-nowrap">{money.format(p.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {settings && onSetSelfNames && (
        <SelfNames names={settings.selfNames} disabled={disabled} onSave={onSetSelfNames} />
      )}
    </section>
  );
}

function Tile({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="exp-tile" role="listitem">
      <span>{label}</span>
      <strong>{wholeMoney.format(value)}</strong>
      <span className="exp-small">{hint}</span>
    </div>
  );
}

/** A category picker. With `automatic`, the first option puts the choice back to the rules. */
export function CategorySelect({
  label,
  value,
  automatic,
  disabled,
  onChange,
}: {
  label: string;
  value: CategoryId;
  automatic: boolean;
  disabled: boolean;
  onChange: (category: CategoryId | null) => void;
}) {
  return (
    <select
      className="exp-cat-select"
      aria-label={label}
      value={automatic ? '' : value}
      disabled={disabled}
      onChange={(e) => onChange((e.target.value || null) as CategoryId | null)}
    >
      <option value="">{automatic ? `${categoryLabel(value)} (automatic)` : 'Automatic'}</option>
      {CATEGORIES.map((c) => (
        <option key={c.id} value={c.id}>
          {c.label}
        </option>
      ))}
    </select>
  );
}

function SelfNames({
  names,
  disabled,
  onSave,
}: {
  names: string[];
  disabled: boolean;
  onSave: (names: string[]) => Promise<boolean>;
}) {
  const [text, setText] = useState(names.join(', '));
  const save = (e: FormEvent) => {
    e.preventDefault();
    onSave(
      text
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean),
    );
  };
  return (
    <details className="exp-others">
      <summary>Your names on statements ({names.length || 'none set'})</summary>
      <form className="exp-filters" onSubmit={save}>
        <label className="exp-grow">
          Names banks print for you, separated by commas. A payment with one of these in it counts
          as moving money between your own accounts.
          <input
            value={text}
            placeholder="e.g. Priya Sharma, Priya Sh, Ms Priya"
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button type="submit" className="exp-btn exp-btn-primary" disabled={disabled}>
          Save names
        </button>
      </form>
    </details>
  );
}
