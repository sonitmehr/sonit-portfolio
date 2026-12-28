import { useEffect, useState, type FormEvent } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { Link } from 'react-router-dom';
import app, { db } from '../../../lib/firebase';
import { plural } from '../../../utils';
import './PsnLogin.css';

interface LastSync {
  syncedAt?: string;
  error?: string | null;
}

/** Written by functions/index.js. The login itself never reaches a browser. */
interface SyncStatus {
  steam?: LastSync;
  psn?: LastSync & { loginUntil?: string };
}

const DAY = 24 * 60 * 60 * 1000;
const WARN_DAYS = 10;

function useSyncStatus() {
  const [status, setStatus] = useState<SyncStatus>();
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'userStats', 'gamingSync'),
        (snapshot) => setStatus(snapshot.data() ?? {}),
        () => setStatus({}),
      ),
    [],
  );
  return status;
}

/** What is wrong with the PlayStation login, or undefined while all is well. */
function findIssue({ psn }: SyncStatus) {
  if (!psn?.loginUntil) return 'No PlayStation login is saved yet.';
  if (psn.error) return `The last PlayStation sync failed: ${psn.error}`;
  const days = Math.floor((Date.parse(psn.loginUntil) - Date.now()) / DAY);
  if (days > WARN_DAYS) return undefined;
  return `The PlayStation login runs out ${days > 0 ? `in ${plural(days, 'day')}` : 'any time now'}.`;
}

/**
 * One line above every admin page, only while the PlayStation login needs attention. Every sync
 * leaves a record, so without one the status couldn't be read (offline, or the test database).
 */
export function PsnLoginNotice() {
  const status = useSyncStatus();
  const issue = status?.psn && findIssue(status);
  if (!issue) return null;
  return (
    <Link to="/admin/gaming" className="psn-login-notice">
      🔑 {issue} <strong>Enter a new login</strong>
    </Link>
  );
}

const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { dateStyle: 'medium' });

const lastSync = (sync?: LastSync) =>
  `${sync?.syncedAt ? `on ${formatDay(sync.syncedAt)}` : 'not yet'}${
    sync?.error ? ' (the last try failed)' : ''
  }`;

/** Sony ends every login after about 60 days, so this makes entering a new one quick. */
export default function PsnLogin() {
  const status = useSyncStatus();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState('');
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ text: string; failed?: boolean }>();

  if (!status) return null;
  const issue = findIssue(status);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setResult(undefined);
    try {
      const savePsnLogin = httpsCallable<{ page: string }, { synced?: number; error?: string }>(
        getFunctions(app, 'us-central1'),
        'savePsnLogin',
        { timeout: 540000 },
      );
      const { synced = 0, error } = (await savePsnLogin({ page })).data;
      setResult(
        error
          ? { text: `The login is saved, but the sync failed: ${error}`, failed: true }
          : { text: `Saved. ${plural(synced, 'PlayStation game')} synced.` },
      );
      setPage('');
      setOpen(false);
    } catch (err) {
      // Firebase adds the status, as in "… once more. [400]". Only our own messages are sentences.
      const text = (err as Error).message.replace(/ \[\d+\]$/, '');
      setResult({
        text: text.endsWith('.')
          ? text
          : 'The server gave no answer. Please try again in a moment.',
        failed: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      className={`gt-notice-card psn-login ${issue ? 'psn-login-due' : ''}`}
      aria-labelledby="psn-login-title"
    >
      <div className="gt-notice-icon">🔑</div>
      <div className="gt-notice-content">
        <h2 id="psn-login-title" className="gt-notice-title">
          PlayStation login
        </h2>
        <p className="gt-notice-desc">
          {issue ?? `Works until about ${formatDay(status.psn!.loginUntil!)}.`}
        </p>
        <p className="gt-notice-desc">
          Your games sync every morning. Last synced: Steam {lastSync(status.steam)}, PlayStation{' '}
          {lastSync(status.psn)}.
        </p>
      </div>
      <button
        type="button"
        className="gt-btn-secondary"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        disabled={saving}
      >
        {open ? 'Close' : 'Enter a new login'}
      </button>
      {open && (
        <form onSubmit={save}>
          <ol>
            <li>
              <a href="https://www.playstation.com/" target="_blank" rel="noreferrer">
                Sign in at PlayStation ↗
              </a>{' '}
              Already signed in? Sign out and in again.
            </li>
            <li>
              In the same browser, open{' '}
              <a
                href="https://ca.account.sony.com/api/v1/ssocookie"
                target="_blank"
                rel="noreferrer"
              >
                the login page ↗
              </a>{' '}
              and copy everything on it.
            </li>
            <li>
              <label htmlFor="psn-login-page">Paste it here:</label>
              <textarea
                id="psn-login-page"
                className="gt-input"
                rows={2}
                value={page}
                onChange={(event) => setPage(event.target.value)}
                autoComplete="off"
                spellCheck={false}
                required
              />
            </li>
          </ol>
          <p className="gt-notice-desc">
            Don’t sign out at PlayStation afterwards, because that cancels the login.
          </p>
          <button type="submit" className="gt-btn-primary" disabled={saving}>
            {saving ? 'Checking and syncing…' : 'Save and sync'}
          </button>
        </form>
      )}
      {result && (
        <p
          className={`gt-notice-desc psn-login-result ${result.failed ? 'is-failed' : ''}`}
          role={result.failed ? 'alert' : 'status'}
        >
          {result.text}
        </p>
      )}
    </section>
  );
}
