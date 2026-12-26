import { formatDates } from '../blog/useBlog';
import Panel from '../components/Panel';
import { Cover, Platform } from './GameCard';
import type { Game } from './games';

const SHOWN = 4;
const RECENT = 90 * 24 * 60 * 60 * 1000;
const DATED = ['psn', 'steam'];

interface Props {
  games: Game[];
  onOpen: (id: string) => void;
}

/**
 * The last games played, going by the dates PlayStation and Steam keep. Clash of Clans and
 * others without one count as recent while the admin marks them as "Playing Now".
 */
export default function RecentlyPlayed({ games, onOpen }: Props) {
  const since = new Date(Date.now() - RECENT).toISOString();
  const dated = games
    .filter((game) => game.lastPlayed > since)
    .sort((a, b) => b.lastPlayed.localeCompare(a.lastPlayed));
  const undated = games
    .filter((game) => game.playing && !game.lastPlayed && !DATED.includes(game.platform))
    .slice(0, SHOWN);
  const recent = [...dated.slice(0, SHOWN - undated.length), ...undated];
  if (!recent.length) return null;

  return (
    <Panel id="recently-played" title="Recently Played">
      <ul className="rpg-recent">
        {recent.map(({ id, title, cover, platform, lastPlayed, village }) => (
          <li key={id} className="rpg-game">
            <div className="rpg-game-top">
              <Cover key={cover} src={cover} />
            </div>
            <div className="rpg-game-body">
              <h3>{title}</h3>
              <p className="rpg-game-line">
                <Platform id={platform} />
                {lastPlayed && (
                  <time dateTime={lastPlayed}>{formatDates({ date: lastPlayed })}</time>
                )}
                {village && (
                  <button type="button" className="rpg-game-open" onClick={() => onOpen(id)}>
                    See my village
                  </button>
                )}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
