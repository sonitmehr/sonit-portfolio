import { useEffect, useState } from 'react';
import { plural } from '../../../utils';
import DayPicker from './DayPicker';
import { formatDays, formatTime } from './format';
import { canNotify, findThisPhone, signOut, signUp } from './push';
import { callFunction, saveSettings, type Reminder } from './useGrowth';
import { useTask } from '../useTask';

interface Props {
  reminder: Reminder;
  /** The ids of all phones and browsers that get it. */
  devices: string[];
  /** Why the last one couldn't be sent. */
  error?: string | null;
  save: (write: Promise<unknown>) => void;
}

async function sendTest(device: string) {
  const { error } = await callFunction<{ error?: string }>('testRoutineReminder', { device });
  if (error) throw new Error(error);
  return 'A test notification is on its way.';
}

/** When the reminder comes, and whether this phone gets it. */
export default function ReminderCard({ reminder: { time, days }, devices, error, save }: Props) {
  const [thisPhone, setThisPhone] = useState<string>();
  const { busy, run, message } = useTask();
  useEffect(() => {
    findThisPhone().then(setThisPhone, () => {});
  }, []);

  const isOn = thisPhone !== undefined && devices.includes(thisPhone);
  const others = devices.length - Number(isOn);
  const change = (part: Partial<Reminder>) =>
    save(saveSettings({ reminder: { time, days, ...part } }));

  return (
    <section className="md-card" aria-labelledby="rt-reminder-title">
      <h2 id="rt-reminder-title">Reminder</h2>
      <p className="md-note">
        {days.length
          ? `${formatDays(days)} at ${formatTime(time)}, only if something isn’t checked yet.`
          : 'No reminders, because no day is picked.'}
      </p>
      <div className="md-field">
        <label htmlFor="rt-reminder-time">Time</label>
        <input
          id="rt-reminder-time"
          type="time"
          // Not `value`: the answer of the database would interrupt the typing.
          defaultValue={time}
          onChange={(event) => event.target.value && change({ time: event.target.value })}
        />
      </div>
      <DayPicker label="Days with a reminder" days={days} onChange={(d) => change({ days: d })} />

      {canNotify() ? (
        <div className="md-actions">
          <span className="rt-switch">{isOn ? 'On for this device' : 'Off for this device'}</span>
          {isOn ? (
            <>
              <button
                type="button"
                className="md-btn"
                disabled={busy}
                onClick={() => run(() => sendTest(thisPhone))}
              >
                Send a test
              </button>
              <button
                type="button"
                className="md-btn"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await signOut(thisPhone);
                    return 'This device gets no more reminders.';
                  })
                }
              >
                Turn off
              </button>
            </>
          ) : (
            <button
              type="button"
              className="md-btn is-filled"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const id = await signUp();
                  setThisPhone(id);
                  return sendTest(id);
                })
              }
            >
              {busy ? 'One moment…' : 'Turn on'}
            </button>
          )}
        </div>
      ) : (
        <p className="md-tip">
          On an iPhone, reminders need the Home Screen app: open this page in Safari, tap Share,
          then <strong>Add to Home Screen</strong>. Open it from there, sign in, and turn them on
          here.
        </p>
      )}
      {others > 0 && <p className="md-note">Also on for {plural(others, 'other device')}.</p>}
      {message ??
        (error && <p className="md-message is-failed">The last reminder didn’t arrive: {error}</p>)}
    </section>
  );
}
