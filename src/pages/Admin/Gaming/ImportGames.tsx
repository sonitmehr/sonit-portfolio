import { useEffect, useState } from 'react';
import { plural } from '../../../utils';
import FormDialog from '../FormDialog';
import GameRow from './GameRow';
import {
  findSaved,
  idOf,
  importGames,
  isPlayed,
  SOURCES,
  type Source,
  type TrackedGame,
} from './games';
import { findGames } from './sync';

interface Props {
  source: Source;
  games: TrackedGame[];
  onDone: (text: string) => void;
  onClose: () => void;
}

/** Shows the games of an account, to add only some of them. */
export default function ImportGames({ source, games, onDone, onClose }: Props) {
  const [found, setFound] = useState<TrackedGame[]>();
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set());
  const [onlyPlayed, setOnlyPlayed] = useState(true);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string>();

  useEffect(() => {
    findGames(source).then(
      (list) => {
        setFound(list);
        setSelection(new Set(list.filter(isPlayed).map((game) => idOf(source, game))));
      },
      (err: Error) => setProblem(err.message),
    );
  }, [source]);

  const shown = found?.filter((game) => !onlyPlayed || isPlayed(game)) ?? [];
  const selected = shown.filter((game) => selection.has(idOf(source, game)));
  const isAll = selected.length === shown.length;

  const toggle = (id: string) => {
    const next = new Set(selection);
    if (!next.delete(id)) next.add(id);
    setSelection(next);
  };

  return (
    <FormDialog title={`Pick from ${SOURCES[source]}`} busy={saving} wide onClose={onClose}>
      {(close) => {
        const save = async () => {
          setSaving(true);
          setProblem(undefined);
          try {
            await importGames(source, selected, games);
            onDone(`${plural(selected.length, `${SOURCES[source]} game`)} saved.`);
            close();
          } catch (err) {
            console.warn('Not saved:', err);
            setProblem('That couldn’t be saved. Please try again.');
          } finally {
            setSaving(false);
          }
        };
        return (
          <div className="md-form">
            {found ? (
              <>
                <label className="md-check">
                  <input
                    type="checkbox"
                    checked={onlyPlayed}
                    onChange={(event) => setOnlyPlayed(event.target.checked)}
                  />
                  Only games I have played
                </label>
                <div className="md-head">
                  <p className="md-note">
                    {selected.length} of {shown.length} selected
                  </p>
                  <button
                    type="button"
                    className="md-btn"
                    onClick={() =>
                      setSelection(
                        new Set(isAll ? undefined : shown.map((game) => idOf(source, game))),
                      )
                    }
                  >
                    {isAll ? 'Select none' : 'Select all'}
                  </button>
                </div>
                <ul className="md-list">
                  {shown.map((game) => {
                    const id = idOf(source, game);
                    return (
                      <li key={id}>
                        <GameRow
                          game={game}
                          note={findSaved(source, game, games) ? 'In your list' : 'New'}
                          selected={selection.has(id)}
                          onClick={() => toggle(id)}
                        />
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              !problem && <p role="status">Loading your games…</p>
            )}
            {problem && (
              <p className="md-message is-failed" role="alert">
                {problem}
              </p>
            )}
            {found && (
              <div className="md-dialog-actions">
                <button
                  type="button"
                  className="md-btn is-filled"
                  onClick={save}
                  disabled={saving || !selected.length}
                >
                  {saving ? 'Saving…' : `Save ${plural(selected.length, 'game')}`}
                </button>
              </div>
            )}
          </div>
        );
      }}
    </FormDialog>
  );
}
