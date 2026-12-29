import { useState } from 'react';
import DeleteQuestion from '../../DeleteQuestion';
import { useTask } from '../../useTask';
import { startOver } from './useNetWorth';

interface FormProps {
  /** A new one has to be typed twice. */
  isNew?: boolean;
  action: string;
  onSubmit: (passphrase: string) => Promise<void>;
}

/** Asks for the passphrase. */
export function PassphraseForm({ isNew, action, onSubmit }: FormProps) {
  const [passphrase, setPassphrase] = useState('');
  const [again, setAgain] = useState('');
  const { busy, run, message } = useTask();

  return (
    <form
      className="md-form"
      onSubmit={(event) => {
        event.preventDefault();
        run(async () => {
          if (isNew && passphrase !== again) throw new Error('These two aren’t the same.');
          await onSubmit(passphrase);
          return '';
        });
      }}
    >
      {/* The name that password managers save it under, apart from the login of this site. */}
      <input
        className="md-sr"
        name="username"
        autoComplete="username"
        value="Net worth"
        readOnly
        tabIndex={-1}
        aria-hidden
      />
      <div className="md-field">
        <label htmlFor="nw-passphrase">Passphrase</label>
        <input
          id="nw-passphrase"
          type="password"
          autoComplete={isNew ? 'new-password' : 'current-password'}
          minLength={isNew ? 12 : undefined}
          aria-describedby={isNew ? 'nw-hint' : undefined}
          value={passphrase}
          onChange={(event) => setPassphrase(event.target.value)}
          required
        />
        {isNew && (
          <p className="md-note" id="nw-hint">
            At least 12 characters. A few random words work well.
          </p>
        )}
      </div>
      {isNew && (
        <div className="md-field">
          <label htmlFor="nw-again">The same again</label>
          <input
            id="nw-again"
            type="password"
            autoComplete="new-password"
            value={again}
            onChange={(event) => setAgain(event.target.value)}
            required
          />
        </div>
      )}
      {message}
      <div className="md-actions">
        <button type="submit" className="md-btn is-filled" disabled={busy}>
          {busy ? 'One moment…' : action}
        </button>
      </div>
    </form>
  );
}

/** Belongs above every form for a new passphrase. */
export const ForgettingWarning = () => (
  <p className="md-tip">
    Nobody can reset it. If you forget it, your entries are lost, so save it in your password
    manager or write it down.
  </p>
);

export function Setup({ onSubmit }: Pick<FormProps, 'onSubmit'>) {
  return (
    <section className="md-card nw-closed" aria-labelledby="nw-closed-title">
      <h2 id="nw-closed-title">Choose a passphrase</h2>
      <p className="md-note">
        Your entries are encrypted on this device before they are saved. Without the passphrase
        nobody can read them, not even someone who gets into your Firebase account.
      </p>
      <ForgettingWarning />
      <PassphraseForm isNew action="Set passphrase" onSubmit={onSubmit} />
    </section>
  );
}

export function Unlock({ onSubmit }: Pick<FormProps, 'onSubmit'>) {
  const [deleting, setDeleting] = useState(false);
  const { busy, run, message } = useTask();

  return (
    <section className="md-card nw-closed" aria-labelledby="nw-closed-title">
      <h2 id="nw-closed-title">Your net worth is locked</h2>
      <PassphraseForm action="Unlock" onSubmit={onSubmit} />
      <p className="md-note">
        This device then stays unlocked until you lock it again or sign out.
      </p>
      <details>
        <summary>Forgot it?</summary>
        {deleting ? (
          <DeleteQuestion
            onKeep={() => setDeleting(false)}
            onDelete={() =>
              run(async () => {
                setDeleting(false);
                await startOver();
                return '';
              })
            }
          >
            Delete all your entries and choose a new passphrase? This can’t be undone.
          </DeleteQuestion>
        ) : (
          <>
            <p className="md-note">
              If another device is still unlocked, open this page there and tap “Change passphrase”.
              Otherwise nobody can bring your entries back. You can only delete them and start over.
            </p>
            <button
              type="button"
              className="md-btn is-danger"
              disabled={busy}
              onClick={() => setDeleting(true)}
            >
              {busy ? 'One moment…' : 'Start over'}
            </button>
          </>
        )}
        {message}
      </details>
    </section>
  );
}
