import { useState } from 'react';
import { PLATFORMS, type Game } from './games';

const TROPHIES = ['platinum', 'gold', 'silver', 'bronze'] as const;
const trophyIcon = (kind: (typeof TROPHIES)[number]) => `/icons/gaming/trophies/trophy-${kind}.png`;

const AWARDS = {
  platinum: { icon: trophyIcon('platinum'), label: 'Platinum trophy' },
  perfect: { icon: '/icons/gaming/ribbons/steam-ribbon.png', label: '100% complete' },
};

export function Cover({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className="rpg-game-cover rpg-post-nocover" aria-hidden="true">
        ✦
      </span>
    );
  }
  return (
    <span className="rpg-game-cover">
      {/* A blurred copy fills the space around covers of another shape. */}
      <img className="rpg-game-backdrop" src={src} alt="" loading="lazy" />
      <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
    </span>
  );
}

/** The platform's icon, or its name when it has none. */
export function Platform({ id }: { id: string }) {
  const { label, icon } = PLATFORMS[id] ?? { label: 'Other', icon: undefined };
  return icon ? <img src={icon} alt={label} title={label} width={16} height={16} /> : <>{label}</>;
}

export default function GameCard({ game, onOpen }: { game: Game; onOpen?: () => void }) {
  const award = game.award && AWARDS[game.award];
  const trophies = TROPHIES.filter((kind) => game.trophies[kind] > 0);

  return (
    <li className="rpg-game">
      <div className="rpg-game-top">
        <Cover key={game.cover} src={game.cover} />
        {award && (
          <img className="rpg-game-award" src={award.icon} alt={award.label} title={award.label} />
        )}
      </div>
      <div className="rpg-game-body">
        <h3>{game.title}</h3>
        {game.note && <p className="text-muted">{game.note}</p>}
        <p className="rpg-game-line">
          <Platform id={game.platform} />
          {game.playtime && <span>{game.playtime}</span>}
        </p>
        {/* Clash of Clans stores its levels as trophies, so they mean nothing here. */}
        {game.platform !== 'supercell' && trophies.length > 0 && (
          <ul className="rpg-game-trophies" aria-label="Trophies">
            {trophies.map((kind) => (
              <li key={kind} title={`${kind} trophies`}>
                <img src={trophyIcon(kind)} alt={kind} width={16} height={16} />
                {game.trophies[kind]}
              </li>
            ))}
          </ul>
        )}
        {game.total > 0 && (
          <div className="rpg-game-progress">
            {game.unlocked}/{game.total} {game.platform === 'psn' ? 'trophies' : 'achievements'}
            <span className="rpg-bar">
              <span
                className="rpg-bar-fill"
                style={{ width: `${Math.min(100, (game.unlocked / game.total) * 100)}%` }}
              />
            </span>
          </div>
        )}
        {onOpen && (
          <button type="button" className="rpg-game-open" onClick={onOpen}>
            See my village
          </button>
        )}
      </div>
    </li>
  );
}
