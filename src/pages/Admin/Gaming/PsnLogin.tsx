import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Icon';
import { findIssue, useSyncStatus } from './syncStatus';
import './PsnLogin.css';

/**
 * One line above every admin page, only while the PlayStation login needs attention. Every sync
 * leaves a record, so without one the status couldn't be read (offline, or the test database).
 */
export function PsnLoginNotice() {
  const status = useSyncStatus();
  const issue = status?.psn && findIssue(status);
  if (!issue) return null;
  return (
    <Link to="/admin/gaming" className="md md-tip md-hover psn-login-notice">
      <Icon name="key" />
      <span>
        {issue} <strong>Enter a new login</strong>
      </span>
    </Link>
  );
}

interface Props {
  busy: boolean;
  /** Gets everything that was on the login page. */
  onSave: (page: string) => void;
}

/** Sony ends every login after about 60 days, so this makes entering a new one quick. */
export default function PsnLogin({ busy, onSave }: Props) {
  const [page, setPage] = useState('');
  return (
    <form
      className="md-steps"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(page);
      }}
    >
      <ol>
        <li>
          <a href="https://www.playstation.com/" target="_blank" rel="noreferrer">
            Sign in at PlayStation
          </a>
          . Already signed in? Sign out and in again.
        </li>
        <li>
          In the same browser, open{' '}
          <a href="https://ca.account.sony.com/api/v1/ssocookie" target="_blank" rel="noreferrer">
            the login page
          </a>{' '}
          and copy everything on it.
        </li>
        <li>
          <label htmlFor="psn-login-page">Paste it here:</label>
          <textarea
            id="psn-login-page"
            className="md-input"
            rows={2}
            value={page}
            onChange={(event) => setPage(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            required
          />
        </li>
      </ol>
      <p className="md-note">
        Don’t sign out at PlayStation afterwards, because that cancels the login.
      </p>
      <button type="submit" className="md-btn is-filled" disabled={busy}>
        {busy ? 'Checking and syncing…' : 'Save and sync'}
      </button>
    </form>
  );
}
