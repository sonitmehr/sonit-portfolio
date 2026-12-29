import { useState, type FormEvent } from 'react';
import { dayOf, timeOf } from '../../../../functions/shared.mjs';
import app from '../../../lib/firebase';
import { plural } from '../../../utils';
import { formatDate, formatTime } from './format';
import { callFunction, saveSettings, type Status } from './useGrowth';
import { useTask } from '../useTask';

interface Answer {
  added: number;
  changed: number;
  removed: number;
  error?: string;
}

async function updateCalendar() {
  const { added, changed, removed, error } = await callFunction<Answer>('updateRoutineCalendar');
  if (error) throw new Error(error);
  const parts = [
    added && `${plural(added, 'event')} added`,
    changed && `${plural(changed, 'event')} changed`,
    removed && `${plural(removed, 'event')} removed`,
  ].filter(Boolean);
  return parts.length ? `Done: ${parts.join(', ')}.` : 'Your calendar is up to date.';
}

const API_PAGE = `https://console.cloud.google.com/apis/library/calendar-json.googleapis.com?project=${app.options.projectId}`;

interface Props {
  calendarId?: string;
  status: Status;
}

/** Connects a Google calendar, and says how the nightly update went. */
export default function CalendarCard({ calendarId = '', status }: Props) {
  const { syncedAt, error } = status.calendar ?? {};
  const [open, setOpen] = useState(false);
  const [id, setId] = useState(calendarId);
  const { busy, run, message } = useTask();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    run(async () => {
      await saveSettings({ calendarId: id.trim() });
      const result = await updateCalendar();
      setOpen(false);
      return `Connected. ${result}`;
    });
  };

  return (
    <section className="md-card" aria-labelledby="rt-calendar-title">
      <h2 id="rt-calendar-title">Google Calendar</h2>
      <p className="md-note">
        {calendarId
          ? `Updated every night. ${
              syncedAt
                ? `Last time: ${formatDate(dayOf(syncedAt))}, ${formatTime(timeOf(syncedAt))}.`
                : 'Not updated yet.'
            }`
          : 'Not connected yet. Your ticks are saved anyway.'}
      </p>
      {!message && error && <p className="md-message is-failed">{error}</p>}
      <div className="md-actions">
        {calendarId && (
          <button
            type="button"
            className="md-btn"
            disabled={busy}
            onClick={() => run(updateCalendar)}
          >
            {busy ? 'One moment…' : 'Update now'}
          </button>
        )}
        <button
          type="button"
          className="md-btn"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close' : calendarId ? 'Change' : 'Connect'}
        </button>
      </div>
      {open && (
        <form className="md-steps" onSubmit={onSubmit}>
          <p className="md-note">Easiest on a computer. You only do this once.</p>
          <ol>
            <li>
              Open{' '}
              <a href={API_PAGE} target="_blank" rel="noreferrer">
                Google Calendar API
              </a>{' '}
              and press <strong>Enable</strong>.
            </li>
            <li>
              In{' '}
              <a href="https://calendar.google.com" target="_blank" rel="noreferrer">
                Google Calendar
              </a>
              , make a new calendar, such as “Routines”.
            </li>
            <li>
              In that calendar’s settings, share it with this address and choose{' '}
              <strong>Make changes to events</strong>:
              <code>
                {status.account ?? 'It shows here about 5 minutes after the site’s update.'}
              </code>
            </li>
            <li>
              <label htmlFor="rt-calendar-id">
                Further down in the same settings, copy the <strong>Calendar ID</strong> and paste
                it here:
              </label>
              <input
                id="rt-calendar-id"
                className="md-input"
                value={id}
                onChange={(event) => setId(event.target.value)}
                placeholder="…@group.calendar.google.com"
                pattern="\s*\S+@\S+\s*"
                title="A calendar ID contains an @, such as …@group.calendar.google.com"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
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
