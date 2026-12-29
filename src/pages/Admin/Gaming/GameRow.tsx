import { platformName, toGame } from '../../../gaming/games';
import { DIFFICULTY_OPTIONS } from '../../../lib/difficulty';
import Thumb from '../Thumb';
import { STATUSES, statusOf, type TrackedGame } from './games';

const join = (parts: unknown[]) => parts.filter(Boolean).join(', ');

/** "62.5 hours, 28 of 36 trophies, challenging, rated 9.5". */
function describe(game: TrackedGame) {
  const { platform, hours, unlocked, total } = toGame(game);
  const { difficulty = 'moderate', priority, rating } = game;
  return join([
    hours > 0 && `${hours} hours`,
    total > 0 && `${unlocked} of ${total} ${platform === 'psn' ? 'trophies' : 'achievements'}`,
    DIFFICULTY_OPTIONS.find(({ value }) => value === difficulty)?.label.toLowerCase(),
    rating && `rated ${rating}`,
    priority === 'high' && statusOf(game) !== 'completed' && 'high priority',
  ]);
}

interface Props {
  game: TrackedGame;
  /** Replaces the first line below the title. */
  note?: string;
  /** Given while games are being selected: whether this one is. */
  selected?: boolean;
  /** Selects it, or opens it. */
  onClick: () => void;
}

/** A game in a list. */
export default function GameRow({ game, note, selected, onClick }: Props) {
  const { title, platform, cover } = toGame(game);
  const status = STATUSES.find(([value]) => value === statusOf(game))![1].toLowerCase();
  const content = (
    <>
      <Thumb src={cover} icon="controller" className="gt-cover" />
      <span className="md-row-text">
        <span className="md-row-title">{title}</span>
        <span className="md-note">
          {note ?? join([platformName(platform), status, game.isPublic && 'public'])}
        </span>
        <span className="md-note">{describe(game)}</span>
      </span>
    </>
  );

  return selected === undefined ? (
    <button type="button" className="md-row md-hover" onClick={onClick} aria-haspopup="dialog">
      <span className="md-sr">Edit</span>
      {content}
    </button>
  ) : (
    <label className="md-row md-hover gt-select">
      <input type="checkbox" checked={selected} onChange={onClick} />
      {content}
    </label>
  );
}
