import type { HTMLAttributes } from 'react';
import { addDays, weekdayOf } from '../../../functions/shared.mjs';
import { WEEK, formatMonth, nameOfWeekday } from './Growth/format';

interface Props {
  /** Such as "2026-12". */
  month: string;
  /** Shown next to its name. */
  note?: string;
  /** What the days show, in words. */
  label: string;
  /** How a day looks, and what a click on it does. */
  propsOf: (day: string) => HTMLAttributes<HTMLElement>;
}

/** A month as a calendar, for a list with the class "md-months". */
export default function Month({ month, note, label, propsOf }: Props) {
  // 31 days from the first can reach into the next month.
  const days = Array.from({ length: 31 }, (_, i) => addDays(`${month}-01`, i)).filter((day) =>
    day.startsWith(month),
  );

  return (
    <li>
      <h3>
        {formatMonth(month)} {note && <span>{note}</span>}
      </h3>
      <div className="md-month" role="img" aria-label={label}>
        {WEEK.map((weekday) => (
          <small key={weekday}>{nameOfWeekday(weekday)[0]}</small>
        ))}
        {days.map((day, i) => (
          <span
            key={day}
            style={i ? undefined : { gridColumnStart: WEEK.indexOf(weekdayOf(day)) + 1 }}
            {...propsOf(day)}
          >
            {Number(day.slice(8))}
          </span>
        ))}
      </div>
    </li>
  );
}
