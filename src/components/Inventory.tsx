import { useState } from 'react';
import type { InventoryItem } from '../types';
import { Icon } from './icons';
import Panel from './Panel';
import Tooltip from './Tooltip';

const LABELS: Record<InventoryItem['category'], string> = {
  language: 'Languages',
  framework: 'Frameworks',
  tool: 'Tools',
  cloud: 'Cloud & Data',
  design: 'Design',
};

const years = (count: number) => `${count} ${count === 1 ? 'year' : 'years'}`;

export default function Inventory({ items }: { items: InventoryItem[] }) {
  const [filter, setFilter] = useState<InventoryItem['category'] | 'all'>('all');
  const categories = (Object.keys(LABELS) as InventoryItem['category'][]).filter((category) =>
    items.some((item) => item.category === category),
  );
  const shown = items.filter((item) => filter === 'all' || item.category === filter);

  return (
    <Panel id="inventory" title="Inventory">
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        {(['all', ...categories] as const).map((category) => (
          <button
            key={category}
            type="button"
            className="rpg-tab"
            aria-pressed={filter === category}
            onClick={() => setFilter(category)}
          >
            {category === 'all' ? 'All' : LABELS[category]}
          </button>
        ))}
      </div>
      <ul className="rpg-slots">
        {shown.map((item) => (
          <li key={item.id} id={`item-${item.id}`}>
            <Tooltip
              className={`rpg-slot ${item.learning ? 'rpg-slot-empty' : ''}`}
              label={item.learning ? `Learning… ${item.name}` : undefined}
              content={
                item.learning ? (
                  <>
                    <strong className="block text-accent">Currently learning…</strong>
                    {item.name}
                  </>
                ) : (
                  <>
                    <strong className="block text-base">{item.name}</strong>
                    {item.flavorName && <em className="block text-accent">{item.flavorName}</em>}
                    {item.years > 0 && <span className="mt-1 block">{years(item.years)}</span>}
                    {item.usedAt.length > 0 && (
                      <span className="block text-muted">Used at {item.usedAt.join(', ')}</span>
                    )}
                  </>
                )
              }
            >
              <span className="rpg-slot-icon">
                {item.learning ? '?' : <Icon icon={item.icon} name={item.name} />}
              </span>
              <span className="rpg-slot-name">{item.learning ? 'Learning…' : item.name}</span>
            </Tooltip>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
