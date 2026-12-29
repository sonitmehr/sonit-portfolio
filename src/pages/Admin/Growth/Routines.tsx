import { useState } from 'react';
import { DEFAULT_REMINDER, type Routine } from '../../../../functions/shared.mjs';
import Icon from '../Icon';
import CalendarCard from './CalendarCard';
import Checklist from './Checklist';
import Consistency from './Consistency';
import ReminderCard from './ReminderCard';
import RoutineCard from './RoutineCard';
import RoutineForm from './RoutineForm';
import { saveSettings, setMissed, setTime, useClock, useGrowth } from './useGrowth';
import './Routines.css';

/** The Routines tab of Admin > Growth. */
export default function Routines() {
  const now = useClock();
  const { routines, settings, status, devices, saving, problem, save } = useGrowth();
  const [editing, setEditing] = useState<Routine | 'new'>();
  const [openId, setOpenId] = useState<string>();
  const open = routines?.find(({ id }) => id === openId);

  if (!routines || !settings) {
    return <p className="md md-note">{problem ?? 'Loading your routines…'}</p>;
  }

  return (
    <div className="md md-stack">
      {problem && (
        <p className="md-message is-failed" role="alert">
          {problem}
        </p>
      )}
      {routines.length ? (
        <>
          <Checklist
            routines={routines}
            checkedAt={settings.checkedAt ?? ''}
            now={now}
            saving={saving}
            onMiss={(id, day, missed) => save(setMissed(id, day, missed))}
            onMove={(id, day, time) => save(setTime(id, day, time))}
            onConfirm={() => save(saveSettings({ checkedAt: now }))}
          />
          <section className="md-stack" aria-labelledby="rt-routines-title">
            <div className="md-head">
              <h2 id="rt-routines-title">Your routines</h2>
              <button type="button" className="md-btn" onClick={() => setEditing('new')}>
                <Icon name="add" />
                Add routine
              </button>
            </div>
            <ul className="md-grid">
              {routines.map((routine) => (
                <RoutineCard
                  key={routine.id}
                  routine={routine}
                  now={now}
                  onOpen={() => setOpenId(routine.id)}
                  onEdit={() => setEditing(routine)}
                />
              ))}
            </ul>
          </section>
        </>
      ) : (
        <div className="md-card">
          <p>
            Add something you do regularly, such as the gym from 6 to 7 am. It counts as done every
            time, until you untick it.
          </p>
          <div className="md-actions">
            <button type="button" className="md-btn is-filled" onClick={() => setEditing('new')}>
              Add your first routine
            </button>
          </div>
        </div>
      )}
      <div className="md-grid">
        <ReminderCard
          reminder={settings.reminder ?? DEFAULT_REMINDER}
          devices={devices}
          error={status.reminder?.error}
          save={save}
        />
        <CalendarCard calendarId={settings.calendarId} status={status} />
      </div>
      {open && <Consistency routine={open} now={now} onClose={() => setOpenId(undefined)} />}
      {editing && (
        <RoutineForm
          routine={editing === 'new' ? undefined : editing}
          now={now}
          save={save}
          onClose={() => setEditing(undefined)}
        />
      )}
    </div>
  );
}
