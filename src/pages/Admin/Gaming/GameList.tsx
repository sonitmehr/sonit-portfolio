import { useState } from 'react';
import { toGame } from '../../../gaming/games';
import { plural } from '../../../utils';
import EntryDialog from '../EntryDialog';
import { SelectField, TextField } from '../fields';
import Icon from '../Icon';
import { useNotice } from '../useNotice';
import GameForm from './GameForm';
import GameRow from './GameRow';
import {
  changeGames,
  deleteGame,
  ORDERS,
  PLATFORM_OPTIONS,
  saveGame,
  STATUSES,
  statusOf,
  type GamesChange,
  type Order,
  type Status,
  type TrackedGame,
} from './games';

type Visibility = 'public' | 'private';

interface ChangeProps {
  count: number;
  onSave: (change: GamesChange) => void;
  onClose: () => void;
}

/** Changes several games at once. */
function ChangeGames({ count, onSave, onClose }: ChangeProps) {
  const [status, setStatus] = useState<Status | ''>('');
  const [visibility, setVisibility] = useState<Visibility | ''>('');
  return (
    <EntryDialog
      title={`Change ${plural(count, 'game')}`}
      action="Save"
      onSave={() =>
        onSave({
          status: status || undefined,
          isPublic: visibility ? visibility === 'public' : undefined,
        })
      }
      onClose={onClose}
    >
      <SelectField
        label="Status"
        value={status}
        onChange={setStatus}
        options={[['', 'Leave as it is'], ...STATUSES]}
      />
      <SelectField
        label="Visibility"
        value={visibility}
        onChange={setVisibility}
        options={[
          ['', 'Leave as it is'],
          ['public', 'Public'],
          ['private', 'Private'],
        ]}
      />
    </EntryDialog>
  );
}

/** All games, with what can be done with them. */
export default function GameList({ games }: { games: TrackedGame[] }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status | 'all'>('all');
  const [visibility, setVisibility] = useState<Visibility | 'all'>('all');
  const [platform, setPlatform] = useState('all');
  const [order, setOrder] = useState<Order>('added');
  const [editing, setEditing] = useState<TrackedGame | 'new'>();
  /** The ids of the selected games. Undefined while a tap opens a game instead. */
  const [selection, setSelection] = useState<ReadonlySet<string>>();
  const [changing, setChanging] = useState(false);
  const { notice, save } = useNotice();

  const count = (test: (game: TrackedGame) => boolean) => games.filter(test).length;
  const isOn = (id: string) => (game: TrackedGame) => toGame(game).platform === id;
  const isIn = (value: Status) => (game: TrackedGame) => statusOf(game) === value;
  const isSeen = (game: TrackedGame) => Boolean(game.isPublic);

  const words = query.trim().toLowerCase();
  const shown = games
    .filter((game) => status === 'all' || isIn(status)(game))
    .filter((game) => visibility === 'all' || isSeen(game) === (visibility === 'public'))
    .filter((game) => platform === 'all' || isOn(platform)(game))
    .filter(
      ({ title, genre, personalNotes }) =>
        !words || [title, genre, personalNotes].some((text) => text?.toLowerCase().includes(words)),
    )
    .sort(ORDERS[order]);

  // Only what can be seen gets changed, also when a filter was set after selecting.
  const selected = shown.filter(({ id }) => selection?.has(id));
  const edited = editing === 'new' ? undefined : editing;

  const toggle = (id: string) => {
    const next = new Set(selection);
    if (!next.delete(id)) next.add(id);
    setSelection(next);
  };

  const change = (changes: GamesChange) => {
    if (changes.status || changes.isPublic !== undefined) {
      save(changeGames(selected, changes), `${plural(selected.length, 'game')} changed.`);
    }
    setSelection(undefined);
  };

  return (
    <>
      <div className="gt-search">
        <TextField
          label="Search"
          type="search"
          value={query}
          onChange={setQuery}
          placeholder="Title, genre or notes"
        />
      </div>
      <div className="md-filters">
        <SelectField
          label="Show"
          value={status}
          onChange={setStatus}
          options={[
            ['all', 'All games'],
            ...STATUSES.map(([id, label]) => [id, `${label} (${count(isIn(id))})`] as const),
          ]}
        />
        <SelectField
          label="Visibility"
          value={visibility}
          onChange={setVisibility}
          options={[
            ['all', 'All'],
            ['public', `Public (${count(isSeen)})`],
            ['private', `Private (${games.length - count(isSeen)})`],
          ]}
        />
        <SelectField
          label="Platform"
          value={platform}
          onChange={setPlatform}
          options={[
            ['all', 'All platforms'],
            ...PLATFORM_OPTIONS.filter(([id]) => games.some(isOn(id))).map(
              ([id, label]) => [id, `${label} (${count(isOn(id))})`] as const,
            ),
          ]}
        />
        <SelectField
          label="Sort by"
          value={order}
          onChange={setOrder}
          options={[
            ['added', 'Newest first'],
            ['updated', 'Last changed'],
            ['title', 'Title'],
            ['hours', 'Hours played'],
            ['achievements', 'Achievements'],
            ['rating', 'Rating'],
            ['difficulty', 'Hardest first'],
          ]}
        />
      </div>
      <div className="md-head gt-head">
        <p className="md-note">{plural(shown.length, 'game')}</p>
        {shown.length > 0 && (
          <button
            type="button"
            className="md-btn"
            onClick={() => setSelection(selection ? undefined : new Set())}
          >
            {selection ? 'Cancel' : 'Select'}
          </button>
        )}
        <button type="button" className="md-btn" onClick={() => setEditing('new')}>
          <Icon name="add" />
          Add game
        </button>
      </div>
      {shown.length > 0 ? (
        <div className="md-card gt-games">
          <ul className="md-list">
            {shown.map((game) => (
              <li key={game.id}>
                <GameRow
                  game={game}
                  selected={selection?.has(game.id)}
                  onClick={() => (selection ? toggle(game.id) : setEditing(game))}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="md-card">
          {games.length ? 'No game matches what is picked above.' : 'No games yet.'}
        </p>
      )}
      {selection && (
        <div className="gt-selection" role="group" aria-label="Selected games">
          <button
            type="button"
            className="md-icon-btn"
            onClick={() => setSelection(undefined)}
            aria-label="Stop selecting"
          >
            <Icon name="close" />
          </button>
          <p role="status">{selected.length} selected</p>
          <button
            type="button"
            className="md-btn"
            onClick={() =>
              setSelection(
                new Set(selected.length < shown.length ? shown.map(({ id }) => id) : undefined),
              )
            }
          >
            {selected.length < shown.length ? 'Select all' : 'Select none'}
          </button>
          <button
            type="button"
            className="md-btn"
            onClick={() => setChanging(true)}
            disabled={!selected.length}
            aria-haspopup="dialog"
          >
            Change
          </button>
        </div>
      )}
      {changing && (
        <ChangeGames count={selected.length} onSave={change} onClose={() => setChanging(false)} />
      )}
      {editing && (
        <GameForm
          game={edited}
          onSave={(details) =>
            save(saveGame(edited, details), edited ? 'Game saved.' : 'Game added.')
          }
          onDelete={() => save(deleteGame(edited!.id), 'Game deleted.')}
          onClose={() => setEditing(undefined)}
        />
      )}
      {notice}
    </>
  );
}
