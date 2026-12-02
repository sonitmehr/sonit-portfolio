import type { Gear } from '../types';
import { issued, usableUrl } from '../utils';
import Panel from './Panel';

const SLOTS: Gear['slot'][] = ['helmet', 'amulet', 'weapon', 'shield', 'armor', 'boots'];

function GearSlot({ slot, gear }: { slot: Gear['slot']; gear?: Gear }) {
  const url = usableUrl(gear?.credentialUrl);
  const body = (
    <>
      <span className="rpg-gear-slot">{slot}</span>
      {gear ? (
        <>
          <span className="rpg-gear-name">{gear.name}</span>
          <span className="text-xs text-muted">{issued(gear)}</span>
        </>
      ) : (
        <span className="text-sm text-muted">Empty slot</span>
      )}
    </>
  );
  return (
    <li className={`rpg-gear gear-${slot}`}>
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className="rpg-gear-box">
          {body}
        </a>
      ) : (
        <div className="rpg-gear-box">{body}</div>
      )}
    </li>
  );
}

export default function EquippedGear({ gear }: { gear: Gear[] }) {
  return (
    <Panel id="gear" title="Equipped Gear" note="Certifications">
      <div className="rpg-loadout">
        <svg className="rpg-silhouette" viewBox="0 0 120 240" aria-hidden="true">
          <path d="M60 6c14 0 22 10 22 25 0 13-7 25-22 25S38 44 38 31C38 16 46 6 60 6ZM46 60h28l20 10c6 4 9 10 10 18l6 50c1 8-10 10-12 2L89 98l-3 48 5 80c0 9-19 10-20 1l-8-66h-6l-8 66c-1 9-20 8-20-1l5-80-3-48-9 42c-2 8-13 6-12-2l6-50c1-8 4-14 10-18Z" />
        </svg>
        <ul className="contents">
          {SLOTS.map((slot) => (
            <GearSlot key={slot} slot={slot} gear={gear.find((item) => item.slot === slot)} />
          ))}
        </ul>
      </div>
    </Panel>
  );
}
