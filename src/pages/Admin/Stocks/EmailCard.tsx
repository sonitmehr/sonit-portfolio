import { useState, type FormEvent } from 'react';
import { useTask } from '../Growth/useTask';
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
    <section className="rt-card st-email" aria-labelledby="st-email-title">
      <h3 id="st-email-title">✉️ Email alerts</h3>
      <p className="rt-note">
        {address ? `Alerts go to ${address}.` : 'Not connected yet, so you get no alerts.'}
      </p>
      {!message && error && <p className="rt-message is-failed">{error}</p>}
      <div className="rt-actions">
        <button
          type="button"
          className={address || open ? 'ct-btn-ghost' : 'ct-btn-primary'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close' : address ? 'Change' : 'Connect Gmail'}
        </button>
      </div>
      {open && (
        <form className="rt-setup" onSubmit={onSubmit}>
          <p className="rt-note">
            The site sends the emails from your own Gmail, with a separate password that Google
            makes for it. You can delete that password at Google at any time.
          </p>
          <ol>
            <li>
              Open{' '}
              <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">
                Google’s app passwords ↗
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
          <button type="submit" className="ct-btn-primary" disabled={busy}>
            {busy ? 'Connecting…' : 'Connect'}
          </button>
        </form>
      )}
      {message}
    </section>
  );
}
