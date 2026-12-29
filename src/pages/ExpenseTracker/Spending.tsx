import { useState, type FormEvent } from 'react';
import { CATEGORIES, categoryKind, categoryLabel, type CategoryId } from '../../expense/categories';
import type { CategorySettings, OnlineTransaction } from '../../expense/types';
import { groupBy, netOut } from '../../expense/totals';
import { plural } from '../../utils';
import { TextField } from '../Admin/fields';
import { money, wholeMoney } from './format';

const percent = new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 });
const shareText = (n: number) => (n > 0 && n < 0.001 ? 'under 0.1%' : percent.format(n));
const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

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
    <section className="md-card" aria-labelledby="exp-spending-title">
      <div>
        <h2 id="exp-spending-title">Where your money goes</h2>
        {dates.length > 0 && (
          <p className="md-note">
            {txns.length} transactions from {shortDate(dates[0])} to {shortDate(dates.at(-1)!)}.
            Money moved between your own accounts and credit card bill payments are left out of
            spending.
          </p>
        )}
      </div>

      <dl className="md-numbers exp-totals">
        <Total label="Spent" value={spent} hint="Everything in the spending categories below" />
        <Total label="Invested" value={invested} hint="Stocks, mutual funds, digital gold" />
        <Total label="Money in" value={income} hint="Salary, interest, refunds, money received" />
        <Total
          label="Moved, not spent"
          value={moved}
          hint="Sent to your other accounts or to pay card bills"
        />
      </dl>

      <div className="exp-split">
        <div>
          <h3>Spending by category</h3>
          {spendRows.length === 0 ? (
            <p className="md-note">No spending in these statements.</p>
          ) : (
            <ul className="md-list">
              {spendRows.map((r) => {
                const share = spent > 0 ? r.total / spent : 0;
                return (
                  <li key={r.category}>
                    <button
                      type="button"
                      className="md-row md-hover exp-row"
                      onClick={() => onPickCategory(r.category)}
                    >
                      <span className="md-row-title">{categoryLabel(r.category)}</span>
                      <span>{wholeMoney.format(r.total)}</span>
                      <progress className="md-progress" value={r.total} max={max} aria-hidden />
                      <span className="md-note">
                        {plural(r.list.length, 'transaction')} · {shareText(share)} of spending
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="md-note">Pick a category to see its transactions below.</p>

          {notSpending.length > 0 && (
            <>
              <h3 className="exp-more">Not counted as spending</h3>
              <ul className="md-list">
                {notSpending.map((r) => (
                  <li key={r.category}>
                    <button
                      type="button"
                      className="md-row md-hover exp-row"
                      onClick={() => onPickCategory(r.category)}
                    >
                      <span className="md-row-title">{categoryLabel(r.category)}</span>
                      <span>{money.format(Math.abs(r.total))}</span>
                      <span className="md-note">{plural(r.list.length, 'transaction')}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div>
          <h3>Top places you paid</h3>
          {onSetMerchant && (
            <p className="md-note">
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
                        <span className="exp-small">{plural(p.list.length, 'payment')}</span>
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

function Total({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{wholeMoney.format(value)}</dd>
      <dd className="exp-small">{hint}</dd>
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
    <details className="md-more">
      <summary>Your names on statements ({names.length || 'none set'})</summary>
      <form className="md-form" onSubmit={save}>
        <TextField
          label="Names banks print for you"
          value={text}
          onChange={setText}
          placeholder="Priya Sharma, Priya Sh, Ms Priya"
          hint="Separate them with commas. A payment with one of these in it counts as moving money between your own accounts."
        />
        <div className="md-actions">
          <button type="submit" className="md-btn is-tonal" disabled={disabled}>
            Save names
          </button>
        </div>
      </form>
    </details>
  );
}
