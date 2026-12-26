import { formatDates } from '../blog/useBlog';
import Panel from '../components/Panel';
import { Cover } from './GameCard';
import { PLATFORMS, type Game } from './games';

const SHOWN = 4;
const RECENT = 90 * 24 * 60 * 60 * 1000;

/** The last games played, going by the dates Steam and PlayStation keep. */
export default function RecentlyPlayed({ games }: { games: Game[] }) {
  const since = new Date(Date.now() - RECENT).toISOString();
  const recent = games
    .filter((game) => game.lastPlayed > since)
    .sort((a, b) => b.lastPlayed.localeCompare(a.lastPlayed))
    .slice(0, SHOWN);
  if (!recent.length) return null;

  return (
    <Panel id="recently-played" title="Recently Played">
      <ul className="rpg-recent">
        {recent.map(({ id, title, cover, platform, lastPlayed }) => (
          <li key={id} className="rpg-game">
            <div className="rpg-game-top">
              <Cover key={cover} src={cover} />
            </div>
            <div className="rpg-game-body">
              <h3>{title}</h3>
              <p className="rpg-game-line">
                <img src={PLATFORMS[platform]?.icon} alt={PLATFORMS[platform]?.label} />
                <time dateTime={lastPlayed}>{formatDates({ date: lastPlayed })}</time>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
