import { useState } from 'react';
import { DEFAULT_REMINDER, type Routine } from '../../../../functions/shared.mjs';
import CalendarCard from './CalendarCard';
import Checklist from './Checklist';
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

  if (!routines || !settings) {
    return <div className="ct-loading">{problem ?? 'Loading your routines...'}</div>;
  }

  return (
    <div className="rt">
      {problem && (
        <p className="rt-message is-failed" role="alert">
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
          <section aria-labelledby="rt-routines-title">
            <div className="rt-section-head">
              <h3 id="rt-routines-title">Your routines</h3>
              <button type="button" className="ct-add-btn" onClick={() => setEditing('new')}>
                + Add routine
              </button>
            </div>
            <ul className="rt-routines">
              {routines.map((routine) => (
                <RoutineCard
                  key={routine.id}
                  routine={routine}
                  now={now}
                  onEdit={() => setEditing(routine)}
                />
              ))}
            </ul>
          </section>
        </>
      ) : (
        <div className="ct-empty">
          <div className="ct-empty-icon">🔁</div>
          <p>
            Add something you do regularly, such as the gym from 6 to 7 am. It counts as done every
            time, until you untick it.
          </p>
          <button type="button" className="ct-btn-primary" onClick={() => setEditing('new')}>
            Add your first routine
          </button>
        </div>
      )}
      <div className="rt-pair">
        <ReminderCard
          reminder={settings.reminder ?? DEFAULT_REMINDER}
          devices={devices}
          error={status.reminder?.error}
          save={save}
        />
        <CalendarCard calendarId={settings.calendarId} status={status} />
      </div>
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
