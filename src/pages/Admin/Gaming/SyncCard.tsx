import { useState } from 'react';
import { plural } from '../../../utils';
import { useTask } from '../useTask';
import { SOURCES, type Source, type TrackedGame } from './games';
import ImportGames from './ImportGames';
import PsnLogin from './PsnLogin';
import { savePsnLogin, syncNow, syncVillage } from './sync';
import { describeSync, findIssue, formatDay, useSyncStatus } from './syncStatus';

/** Brings in what is new at Steam, PlayStation and Supercell. */
export default function SyncCard({ games }: { games: TrackedGame[] }) {
  const status = useSyncStatus();
  const { busy, run, message } = useTask();
  const [loginOpen, setLoginOpen] = useState(false);
  const [source, setSource] = useState<Source>();
  const issue = status && findIssue(status);

  const saveLogin = (page: string) =>
    run(async () => {
      const { synced, error } = await savePsnLogin(page);
      setLoginOpen(false);
      if (error) throw new Error(`The login is saved, but the sync failed: ${error}`);
      return `Saved. ${plural(synced, 'PlayStation game')} synced.`;
    });

  return (
    <section className="md-card" aria-labelledby="gt-sync-title">
      <h2 id="gt-sync-title">Sync</h2>
      <div>
        <p className="md-note">
          Your games sync every morning.
          {status &&
            ` Last synced: Steam ${describeSync(status.steam)}, PlayStation ${describeSync(status.psn)}.`}
        </p>
        {status && (
          <p className={issue ? 'md-message is-failed' : 'md-note'}>
            {issue ??
              `The PlayStation login works until about ${formatDay(status.psn!.loginUntil!)}.`}
          </p>
        )}
      </div>
      <div className="md-actions">
        <button
          type="button"
          className="md-btn is-tonal"
          onClick={() => run(syncNow)}
          disabled={busy}
        >
          {busy ? 'Syncing…' : 'Sync now'}
        </button>
        <button
          type="button"
          className="md-btn"
          onClick={() => run(() => syncVillage(games))}
          disabled={busy}
        >
          Sync Clash of Clans
        </button>
        {/* Only the development server on your own computer can list them. */}
        {import.meta.env.DEV &&
          (Object.keys(SOURCES) as Source[]).map((id) => (
            <button
              key={id}
              type="button"
              className="md-btn"
              onClick={() => setSource(id)}
              disabled={busy}
              aria-haspopup="dialog"
            >
              Pick from {SOURCES[id]}
            </button>
          ))}
        <button
          type="button"
          className="md-btn"
          onClick={() => setLoginOpen(!loginOpen)}
          disabled={busy}
          aria-expanded={loginOpen}
        >
          {loginOpen ? 'Close' : 'New PlayStation login'}
        </button>
      </div>
      {loginOpen && <PsnLogin busy={busy} onSave={saveLogin} />}
      {message}
      {source && (
        <ImportGames
          source={source}
          games={games}
          onDone={(text) => run(async () => text)}
          onClose={() => setSource(undefined)}
        />
      )}
    </section>
  );
}
