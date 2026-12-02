import { useRef, useState, type FormEvent } from 'react';
import { loadFirebase, track } from '../track';
import { readStorage, writeStorage } from '../utils';
import Modal from './Modal';

const LIMIT_KEY = 'contact_submissions';
const LIMIT = 3;
const HOUR = 60 * 60 * 1000;

function recentSubmissions(): number[] {
  try {
    const saved: unknown = JSON.parse(readStorage(LIMIT_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((time) => Date.now() - time < HOUR) : [];
  } catch {
    return [];
  }
}

type Errors = Partial<Record<'name' | 'email' | 'message', string>>;

interface Props {
  onClose: () => void;
}

export default function RecruitModal({ onClose }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [failure, setFailure] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const data = new FormData(form.current!);
    const field = (key: string) => String(data.get(key) ?? '').trim();
    const message = { name: field('name'), email: field('email'), message: field('message') };
    const company = field('company');

    const found: Errors = {};
    if (!message.name) found.name = 'Enter your name.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(message.email)) found.email = 'Enter a valid email.';
    if (!message.message) found.message = 'Enter a message.';
    setErrors(found);
    setFailure('');
    const firstInvalid = Object.keys(found)[0];
    if (firstInvalid) {
      form.current!.querySelector<HTMLElement>(`[name=${firstInvalid}]`)?.focus();
      return;
    }
    // Bots fill the hidden field. Pretend it worked and send nothing.
    if (field('website')) {
      setStatus('sent');
      return;
    }
    const recent = recentSubmissions();
    if (recent.length >= LIMIT) {
      const minutes = Math.ceil((Math.min(...recent) + HOUR - Date.now()) / 60000);
      setFailure(`You have sent ${LIMIT} messages recently. Try again in ${minutes} min.`);
      return;
    }

    setStatus('sending');
    try {
      await (await loadFirebase()).sendMessage(company ? { ...message, company } : message);
      writeStorage(LIMIT_KEY, JSON.stringify([...recent, Date.now()]));
      setStatus('sent');
      track('message_sent');
    } catch (error) {
      if (import.meta.env.DEV) console.error('Message failed:', error);
      setStatus('idle');
      setFailure('The message was not sent. Try again, or use a link in the footer.');
    }
  };

  const input = (key: 'name' | 'email', label: string, type: string) => (
    <label className="rpg-field">
      {label}
      <input
        name={key}
        type={type}
        maxLength={100}
        autoComplete={key}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `error-${key}` : undefined}
      />
      {errors[key] && (
        <span id={`error-${key}`} className="rpg-error">
          {errors[key]}
        </span>
      )}
    </label>
  );

  return (
    <Modal title="Contact Me" onClose={onClose}>
      <h2 className="rpg-title pr-10">Contact Me</h2>
      {status === 'sent' ? (
        <div role="status">
          <p className="mt-4 leading-relaxed">Your message was sent. Thanks for reaching out.</p>
          <button type="button" className="rpg-btn mt-6" onClick={onClose}>
            Back to portfolio
          </button>
        </div>
      ) : (
        <form ref={form} noValidate onSubmit={submit} className="mt-4 grid gap-4">
          <p className="text-muted">Hiring, or just want to talk? Send me a message.</p>
          {input('name', 'Name', 'text')}
          {input('email', 'Email', 'email')}
          <label className="rpg-field">
            Company (optional)
            <input name="company" maxLength={100} autoComplete="organization" />
          </label>
          <label className="rpg-field">
            Message
            <textarea
              name="message"
              rows={4}
              maxLength={2000}
              aria-invalid={Boolean(errors.message)}
              aria-describedby={errors.message ? 'error-message' : undefined}
            />
            {errors.message && (
              <span id="error-message" className="rpg-error">
                {errors.message}
              </span>
            )}
          </label>
          <input
            name="website"
            className="sr-only"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
          />
          {failure && (
            <p role="alert" className="rpg-error">
              {failure}
            </p>
          )}
          <button type="submit" className="rpg-btn rpg-btn-primary" disabled={status === 'sending'}>
            {status === 'sending' ? 'Sending…' : 'Send message'}
          </button>
        </form>
      )}
    </Modal>
  );
}
