import Loading from '../Loading';
import { useCollection } from '../useCollection';
import GameList from './GameList';
import { statusOf, type Status, type TrackedGame } from './games';
import SyncCard from './SyncCard';
import './GamingTracker.css';

/** Admin > Gaming. */
export default function GamingTracker() {
  const { items: games, failed } = useCollection<TrackedGame>('gamingProgress');
  if (!games) return <Loading failed={failed} />;

  const count = (status: Status) => games.filter((game) => statusOf(game) === status).length;
  const hours = games.reduce((sum, game) => sum + (Number(game.playtimeHours) || 0), 0);

  return (
    <div className="md md-stack">
      <dl className="md-card md-numbers">
        {[
          ['Games', games.length],
          ['Playing now', count('in_progress')],
          ['Completed', count('completed')],
          ['Hours played', Math.round(hours).toLocaleString('en-IN')],
        ].map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <SyncCard games={games} />
      <GameList games={games} />
    </div>
  );
}
