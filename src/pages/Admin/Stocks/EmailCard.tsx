import { useState, type FormEvent } from 'react';
import { useTask } from '../useTask';
import { connectEmail, type Email } from './useStocks';

/** Connects the Gmail address that the alerts are sent from and to. */
export default function EmailCard({ email: { address, error } }: { email: Email }) {
  const [open, setOpen] = useState(false);
  const [newAddress, setNewAddress] = useState(address ?? '');
  const [password, setPassword] = useState('');
  const { busy, run, message } = useTask();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    run(async () => {
      await connectEmail(newAddress.trim(), password);
      setPassword('');
      setOpen(false);
      return 'Connected. A first email is on its way to you.';
    });
  };

  return (
    <section className="md-card" aria-labelledby="st-email-title">
      <h2 id="st-email-title">Email alerts</h2>
      <p className="md-note">
        {address ? `Alerts go to ${address}.` : 'Not connected yet, so you get no alerts.'}
      </p>
      {!message && error && <p className="md-message is-failed">{error}</p>}
      <div className="md-actions">
        <button
          type="button"
          className={`md-btn ${address || open ? '' : 'is-filled'}`}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close' : address ? 'Change' : 'Connect Gmail'}
        </button>
      </div>
      {open && (
        <form className="md-steps" onSubmit={onSubmit}>
          <p className="md-note">
            The site sends the emails from your own Gmail, with a separate password that Google
            makes for it. You can delete that password at Google at any time.
          </p>
          <ol>
            <li>
              Open{' '}
              <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">
                Google’s app passwords
              </a>
              . It only works with 2-Step Verification switched on.
            </li>
            <li>
              Type a name, such as “Stock alerts”, and press <strong>Create</strong>.
            </li>
            <li>
              <label htmlFor="st-address">Your Gmail address:</label>
              <input
                id="st-address"
                className="md-input"
                type="email"
                value={newAddress}
                onChange={(event) => setNewAddress(event.target.value)}
                autoComplete="email"
                required
              />
            </li>
            <li>
              <label htmlFor="st-password">
                The 16 letters Google shows you, not your normal password:
              </label>
              <input
                id="st-password"
                className="md-input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                pattern="(\s*[A-Za-z]){16}\s*"
                title="An app password has 16 letters"
                autoComplete="off"
                required
              />
            </li>
          </ol>
          <button type="submit" className="md-btn is-filled" disabled={busy}>
            {busy ? 'Connecting…' : 'Connect'}
          </button>
        </form>
      )}
      {message}
    </section>
  );
}
