import type { Passive } from '../types';

export default function PassiveAbilities({ passives }: { passives: Passive[] }) {
  if (!passives.length) return null;
  return (
    <div className="mt-7 border-0 border-t border-solid border-line pt-5">
      <h3 className="rpg-subtitle mb-3">Passive Abilities</h3>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {passives.map((passive) => (
          <li key={passive.id} className="rpg-passive">
            <p className="font-semibold">{passive.name}</p>
            <p className="text-sm text-muted">{passive.effect}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
