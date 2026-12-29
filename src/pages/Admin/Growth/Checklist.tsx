import { useState } from 'react';
import {
  HISTORY_DAYS,
  addDays,
  dayOf,
  findUnchecked,
  slots,
  type Routine,
  type Slot,
  type Time,
} from '../../../../functions/shared.mjs';
import Icon from '../Icon';
import { formatDate, formatSpan, nameOfDay } from './format';
import SlotForm from './SlotForm';

interface Props {
  routines: Routine[];
  checkedAt: string;
  now: string;
  saving: boolean;
  onMiss: (id: string, day: string, missed: boolean) => void;
  /** Without a time, it goes back to the planned one. */
  onMove: (id: string, day: string, time?: Time) => void;
  onConfirm: () => void;
}

/** Today's routines and those since the last check, ticked until the user unticks them. */
export default function Checklist({
  routines,
  checkedAt,
  now,
  saving,
  onMiss,
  onMove,
  onConfirm,
}: Props) {
  const [weeks, setWeeks] = useState(0);
  const [editing, setEditing] = useState<Slot & { routine: Routine }>();
  const today = dayOf(now);
  const waiting = findUnchecked(routines, checkedAt, now).length > 0;

  const days = [];
  for (let back = 0; back < HISTORY_DAYS; back++) {
    const day = addDays(today, -back);
    const planned = routines
      .flatMap((routine) => slots(routine, day, day).map((slot) => ({ ...slot, routine })))
      .sort((a, b) => a.start.localeCompare(b.start));
    // Far enough back for a Monday to show the weekend and Friday evening.
    const isNew = back <= 3 && planned.some(({ ends }) => ends > checkedAt);
    if (back === 0 || (planned.length > 0 && (isNew || back <= weeks * 7))) {
      days.push({ day, planned });
    }
  }
  const oldestShown = days[days.length - 1].day;
  const hasEarlier =
    weeks * 7 < HISTORY_DAYS && routines.some(({ plans }) => plans[0].from < oldestShown);

  const stateOf = ({ ends, missed }: { ends: string; missed: boolean }) => {
    if (missed) return { name: 'missed', text: 'Missed' };
    if (ends > now) return { name: 'planned', text: 'Planned' };
    return ends > checkedAt ? { name: 'waiting', text: 'Done?' } : { name: 'done', text: 'Done' };
  };

  return (
    <section className="md-card" aria-labelledby="rt-check-title">
      <h2 id="rt-check-title" className="md-sr">
        Your days
      </h2>
      {days.map(({ day, planned }) => (
        <div key={day} className="rt-day">
          <h3>
            {nameOfDay(day, today) ?? formatDate(day)}
            {nameOfDay(day, today) && <span> {formatDate(day)}</span>}
          </h3>
          {planned.length ? (
            <ul>
              {planned.map((slot) => {
                const state = stateOf(slot);
                return (
                  <li key={slot.routine.id} className={`rt-slot is-${state.name}`}>
                    <label>
                      <input
                        type="checkbox"
                        checked={!slot.missed}
                        onChange={() => onMiss(slot.routine.id, day, !slot.missed)}
                      />
                      <span className="rt-slot-title">{slot.plan.title}</span>
                      <span className="rt-slot-time">
                        {formatSpan(slot)}
                        {slot.moved && ` instead of ${formatSpan(slot.plan)}`}
                      </span>
                      <span className="rt-slot-state">{state.text}</span>
                    </label>
                    <button
                      type="button"
                      className="md-icon-btn"
                      onClick={() => setEditing(slot)}
                      aria-label={`Edit ${slot.plan.title} on ${formatDate(day)}`}
                    >
                      <Icon name="edit" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="md-note">Nothing planned today.</p>
          )}
        </div>
      ))}
      <div className="md-actions">
        {waiting ? (
          <button type="button" className="md-btn is-filled" onClick={onConfirm}>
            Looks right
          </button>
        ) : (
          <p className="md-note">All checked</p>
        )}
        {hasEarlier && (
          <button type="button" className="md-btn" onClick={() => setWeeks(weeks + 1)}>
            Earlier days
          </button>
        )}
        <span className="md-note" role="status">
          {saving && 'Saving…'}
        </span>
      </div>
      {waiting && (
        <p className="md-note">
          Everything counts as done. Untick what you missed, then tap “Looks right” to skip the
          reminder.
        </p>
      )}
      {editing && (
        <SlotForm
          slot={editing}
          onSave={(time) => onMove(editing.routine.id, editing.day, time)}
          onClose={() => setEditing(undefined)}
        />
      )}
    </section>
  );
}
