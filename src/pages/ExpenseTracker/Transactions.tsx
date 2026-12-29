import { useMemo, useState } from 'react';
import { CATEGORIES, categoryLabel, type CategoryId } from '../../expense/categories';
import type { OnlineCopy, OnlineTransaction } from '../../expense/types';
import { SelectField, TextField } from '../Admin/fields';
import { money, shortDate } from './format';
import { CategorySelect } from './Spending';

export default function Transactions({
  sources,
  transactions,
  disabled = false,
  category,
  onCategoryFilter,
  onSetCategory,
}: {
  sources: OnlineCopy['sources'];
  transactions: OnlineTransaction[];
  disabled?: boolean;
  category: CategoryId | 'all';
  onCategoryFilter: (category: CategoryId | 'all') => void;
  /** Left out on the live site, where categories are read-only. */
  onSetCategory?: (key: string, category: CategoryId | null) => void;
}) {
  const [source, setSource] = useState('all');
  const [direction, setDirection] = useState('all');
  const [query, setQuery] = useState('');
  const names = useMemo(() => new Map(sources.map((s) => [s.address, s.name])), [sources]);
  const withTxns = sources.filter((s) => transactions.some((t) => t.source === s.address));

  const q = query.trim().toLowerCase();
  const rows = transactions.filter(
    (t) =>
      (source === 'all' || t.source === source) &&
      (direction === 'all' || t.direction === direction) &&
      (category === 'all' || t.category === category) &&
      (!q || `${t.merchant} ${t.description}`.toLowerCase().includes(q)),
  );
  const out = rows.filter((t) => t.direction === 'debit').reduce((s, t) => s + t.amount, 0);
  const inn = rows.filter((t) => t.direction === 'credit').reduce((s, t) => s + t.amount, 0);

  return (
    <section className="md-card" id="exp-transactions">
      <h2>Transactions</h2>
      <div className="md-filters">
        <SelectField<CategoryId | 'all'>
          label="Category"
          value={category}
          onChange={onCategoryFilter}
          options={[
            ['all', 'All categories'],
            ...CATEGORIES.map(({ id, label }) => [id, label] as const),
          ]}
        />
        <SelectField
          label="Sender"
          value={source}
          onChange={setSource}
          options={[
            ['all', 'All senders'],
            ...withTxns.map(({ address, name }) => [address, name] as const),
          ]}
        />
        <SelectField
          label="Direction"
          value={direction}
          onChange={setDirection}
          options={[
            ['all', 'In and out'],
            ['debit', 'Money out'],
            ['credit', 'Money in'],
          ]}
        />
        <TextField
          label="Search"
          type="search"
          value={query}
          onChange={setQuery}
          placeholder="Swiggy"
        />
      </div>
      <p className="md-note" aria-live="polite">
        {rows.length} shown · out {money.format(out)} · in {money.format(inn)}
      </p>
      <div className="exp-table-wrap">
        <table className="exp-table exp-payments">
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
                  <span className="exp-small">{t.description}</span>
                </td>
                <td title={t.categoryBy}>
                  {onSetCategory ? (
                    <CategorySelect
                      label={`Category for ${t.merchant} on ${shortDate(t.date)}`}
                      value={t.category}
                      automatic={t.categoryBy !== 'Picked by you'}
                      disabled={disabled}
                      onChange={(c) => onSetCategory(t.key, c)}
                    />
                  ) : (
                    categoryLabel(t.category)
                  )}
                  <span className="exp-small">{t.categoryBy}</span>
                </td>
                <td className="exp-nowrap">{names.get(t.source) ?? t.source}</td>
                <td className={`exp-num exp-nowrap ${t.direction === 'credit' ? 'exp-in' : ''}`}>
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
