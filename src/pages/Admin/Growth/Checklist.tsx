import { useState } from 'react';
import {
  HISTORY_DAYS,
  addDays,
  dayOf,
  findUnchecked,
  slots,
  type Routine,
} from '../../../../functions/shared.mjs';
import { formatDate, formatSpan, nameOfDay } from './format';

interface Props {
  routines: Routine[];
  checkedAt: string;
  now: string;
  saving: boolean;
  onMiss: (id: string, day: string, missed: boolean) => void;
  onConfirm: () => void;
}

/** Today's routines and those since the last check, ticked until the user unticks them. */
export default function Checklist({ routines, checkedAt, now, saving, onMiss, onConfirm }: Props) {
  const [weeks, setWeeks] = useState(0);
  const today = dayOf(now);
  const waiting = findUnchecked(routines, checkedAt, now).length > 0;

  const days = [];
  for (let back = 0; back < HISTORY_DAYS; back++) {
    const day = addDays(today, -back);
    const planned = routines
      .flatMap((routine) => slots(routine, day, day).map((slot) => ({ ...slot, routine })))
      .sort((a, b) => a.plan.start.localeCompare(b.plan.start));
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
    <section className="rt-card" aria-labelledby="rt-check-title">
      <h3 id="rt-check-title" className="rt-sr">
        Your days
      </h3>
      {days.map(({ day, planned }) => (
        <div key={day} className="rt-day">
          <h4>
            {nameOfDay(day, today) ?? formatDate(day)}
            {nameOfDay(day, today) && <span> {formatDate(day)}</span>}
          </h4>
          {planned.length ? (
            <ul>
              {planned.map((slot) => {
                const state = stateOf(slot);
                return (
                  <li key={slot.routine.id}>
                    <label className={`rt-slot is-${state.name}`}>
                      <input
                        type="checkbox"
                        checked={!slot.missed}
                        onChange={() => onMiss(slot.routine.id, day, !slot.missed)}
                      />
                      <span className="rt-slot-title">{slot.plan.title}</span>
                      <span className="rt-slot-time">{formatSpan(slot.plan)}</span>
                      <span className="rt-slot-state">{state.text}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rt-note">Nothing planned today.</p>
          )}
        </div>
      ))}
      <div className="rt-actions">
        {waiting ? (
          <button type="button" className="ct-btn-primary" onClick={onConfirm}>
            Looks right
          </button>
        ) : (
          <p className="rt-checked">✓ All checked</p>
        )}
        {hasEarlier && (
          <button type="button" className="ct-btn-ghost" onClick={() => setWeeks(weeks + 1)}>
            Earlier days
          </button>
        )}
        <span className="rt-saving" role="status">
          {saving && 'Saving…'}
        </span>
      </div>
      {waiting && (
        <p className="rt-note">
          Everything counts as done. Untick what you missed, then tap “Looks right” to skip the
          reminder.
        </p>
      )}
    </section>
  );
}
