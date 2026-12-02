import { m } from 'framer-motion';
import type { Passive, Stat } from '../types';
import Panel from './Panel';
import PassiveAbilities from './PassiveAbilities';
import Tooltip from './Tooltip';

export default function StatsPanel({ stats, passives }: { stats: Stat[]; passives: Passive[] }) {
  return (
    <Panel id="stats" title="Stats">
      <ul className="grid gap-2">
        {stats.map((stat) => (
          <li key={stat.id}>
            <Tooltip className="rpg-stat" content={stat.details ?? `${stat.name}: ${stat.tier}`}>
              <span className="flex justify-between gap-3">
                <span className="font-semibold">{stat.name}</span>
                <span className="text-accent">{stat.tier}</span>
              </span>
              <span className="rpg-bar">
                <m.span
                  className="rpg-bar-fill"
                  style={{ originX: 0 }}
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: Math.max(0, Math.min(100, stat.value)) / 100 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.9, ease: 'easeOut' }}
                />
              </span>
            </Tooltip>
          </li>
        ))}
      </ul>
      <PassiveAbilities passives={passives} />
    </Panel>
  );
}
