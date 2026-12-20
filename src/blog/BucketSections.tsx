import { useMemo, useState } from 'react';
import Panel from '../components/Panel';
import type { BucketCategory, BucketItem, BucketStatus } from '../types';

const RARITY = {
  casual: 'common',
  moderate: 'rare',
  challenging: 'epic',
  epic: 'legendary',
} as const;
const STATUS: Record<BucketStatus, { label: string; mark: string }> = {
  completed: { label: 'Done', mark: '✔' },
  doing: { label: 'In progress', mark: '▶' },
  todo: { label: 'On the list', mark: '◇' },
};
const FILTERS: [BucketStatus | 'all', string][] = [
  ['all', 'All'],
  ['doing', 'In progress'],
  ['todo', 'On the list'],
  ['completed', 'Done'],
];
const TRAVEL = 'places';

const statusOf = (item: BucketItem): BucketStatus => item.status ?? 'todo';
const rarityOf = (item: BucketItem) => `rarity-${RARITY[item.difficulty ?? 'moderate']}`;
/** In progress first, then the list, then done; newest first within each. */
const ORDER: Record<BucketStatus, number> = { doing: 0, todo: 1, completed: 2 };
const byStatus = (a: BucketItem, b: BucketItem) =>
  ORDER[statusOf(a)] - ORDER[statusOf(b)] || (b.createdAt ?? '').localeCompare(a.createdAt ?? '');

function StatusBadge({ item }: { item: BucketItem }) {
  const status = STATUS[statusOf(item)];
  return (
    <span className={`rpg-status rpg-status-${statusOf(item)}`}>
      <span aria-hidden="true">{status.mark}</span> {status.label}
    </span>
  );
}

function Goal({ item, category }: { item: BucketItem; category?: BucketCategory }) {
  return (
    <li className={`rpg-goal ${rarityOf(item)} ${statusOf(item) === 'completed' ? 'is-done' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <StatusBadge item={item} />
        {category && (
          <span className="text-sm text-muted">
            <span aria-hidden="true">{category.icon}</span> {category.label}
          </span>
        )}
      </div>
      <h3 className="rpg-goal-title">{item.title}</h3>
      {item.description && <p className="text-muted">{item.description}</p>}
      {item.location && <p className="text-sm text-muted">📍 {item.location}</p>}
    </li>
  );
}

interface Props {
  categories: BucketCategory[];
  items: BucketItem[];
}

/** Progress, highlights, travel and the quest log for the public goals. */
export default function BucketSections({ categories: allCategories, items: raw }: Props) {
  const [tab, setTab] = useState('all');
  const [filter, setFilter] = useState<BucketStatus | 'all'>('all');

  const items = useMemo(() => [...raw].sort(byStatus), [raw]);
  const categories = useMemo(() => {
    const used = new Set(items.map((item) => item.category));
    return allCategories.filter((cat) => cat.id !== TRAVEL && used.has(cat.id));
  }, [allCategories, items]);
  const categoryOf = (id: string) => allCategories.find((cat) => cat.id === id);

  const featured = items.filter((item) => item.featured);
  const travel = items.filter((item) => item.category === TRAVEL);
  const explored = travel.filter((item) => statusOf(item) === 'completed');
  const upcoming = travel.filter((item) => statusOf(item) !== 'completed');
  const quests = items.filter(
    (item) =>
      item.category !== TRAVEL &&
      (tab === 'all' || item.category === tab) &&
      (filter === 'all' || statusOf(item) === filter),
  );
  const count = (status: BucketStatus) => items.filter((item) => statusOf(item) === status).length;

  if (!items.length) return <p className="text-muted">Nothing on the list yet.</p>;

  return (
    <>
      {items.length > 0 && (
        <ul className="rpg-highlights" aria-label="Progress">
          <li>
            <strong>{count('completed')}</strong>
            <span>Done</span>
          </li>
          <li>
            <strong>{count('doing')}</strong>
            <span>In progress</span>
          </li>
          <li>
            <strong>{explored.length}</strong>
            <span>Places explored</span>
          </li>
          <li>
            <strong>{count('todo')}</strong>
            <span>Still on the list</span>
          </li>
        </ul>
      )}

      {featured.length > 0 && (
        <Panel id="highlights" title="Highlights">
          <ul className="rpg-goals">
            {featured.map((item) => (
              <Goal key={item.id} item={item} category={categoryOf(item.category)} />
            ))}
          </ul>
        </Panel>
      )}

      {travel.length > 0 && (
        <Panel
          id="travel"
          title="Travel & Treks"
          note={`${explored.length} of ${travel.length} explored`}
        >
          <span className="rpg-bar mb-6" aria-hidden="true">
            <span
              className="rpg-bar-fill"
              style={{ transform: `scaleX(${explored.length / travel.length})` }}
            />
          </span>
          <div className="grid gap-8 md:grid-cols-2">
            {[
              ['Next up', upcoming],
              ['Explored', explored],
            ].map(([heading, list]) => (
              <div key={heading as string}>
                <h3 className="rpg-subtitle mb-3">{heading as string}</h3>
                <ul className="rpg-pins">
                  {(list as BucketItem[]).map((item) => (
                    <li key={item.id} className={statusOf(item) === 'completed' ? 'is-done' : ''}>
                      <span className="rpg-pin" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">
                          {item.title}
                          {statusOf(item) === 'doing' && (
                            <span className="rpg-status rpg-status-doing ml-2">In progress</span>
                          )}
                        </p>
                        {(item.location || item.description) && (
                          <p className="text-sm text-muted">
                            {[item.location, item.description].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {categories.length > 0 && (
        <Panel id="quests" title="Quest Log" note="Everything else on the list">
          <div className="mb-4 flex flex-wrap gap-1" role="group" aria-label="Category">
            {[{ id: 'all', label: 'All', icon: '✦' }, ...categories].map((cat) => (
              <button
                key={cat.id}
                type="button"
                className="rpg-tab"
                aria-pressed={tab === cat.id}
                onClick={() => setTab(cat.id)}
              >
                <span aria-hidden="true">{cat.icon}</span> {cat.label}
              </button>
            ))}
          </div>
          <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Status">
            {FILTERS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                className="rpg-chip"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
          {quests.length ? (
            <ul className="rpg-goals">
              {quests.map((item) => (
                <Goal
                  key={item.id}
                  item={item}
                  category={tab === 'all' ? categoryOf(item.category) : undefined}
                />
              ))}
            </ul>
          ) : (
            <p className="text-muted">Nothing here with this filter.</p>
          )}
        </Panel>
      )}
    </>
  );
}
