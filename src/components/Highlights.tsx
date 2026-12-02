import type { Profile } from '../types';

export default function Highlights({ items = [] }: { items?: Profile['highlights'] }) {
  if (!items.length) return null;
  return (
    <section aria-label="Highlights">
      <ul className="rpg-highlights">
        {items.map((item) => (
          <li key={item.label}>
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
