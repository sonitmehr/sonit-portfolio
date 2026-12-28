import {
  addDays,
  dayOf,
  slots,
  sumUp,
  weekdayOf,
  type Routine,
} from '../../../../functions/shared.mjs';
import { formatDate, formatDays, formatSpan } from './format';

const WEEKS = 12;

/** The last twelve weeks as small squares: a column per week, from Monday to Sunday. */
function History({ routine, now }: { routine: Routine; now: string }) {
  const today = dayOf(now);
  const monday = addDays(today, -((weekdayOf(today) + 6) % 7));
  const first = addDays(monday, -7 * (WEEKS - 1));
  const planned = new Map(slots(routine, first, today).map((slot) => [slot.day, slot]));

  const squares = Array.from({ length: WEEKS * 7 }, (_, i) => {
    const day = addDays(first, i);
    const slot = planned.get(day);
    const state = !slot ? 'free' : slot.missed ? 'missed' : slot.ends > now ? 'planned' : 'done';
    return { day, state: day > today ? 'later' : state };
  });
  const count = (state: string) => squares.filter((square) => square.state === state).length;

  return (
    <div
      className="rt-history"
      role="img"
      aria-label={`The last ${WEEKS} weeks: ${count('done')} times done, ${count('missed')} missed`}
    >
      {squares.map(({ day, state }) => (
        <span
          key={day}
          className={`is-${state}`}
          title={
            state === 'done' || state === 'missed' ? `${formatDate(day)}: ${state}` : undefined
          }
        />
      ))}
    </div>
  );
}

interface Props {
  routine: Routine;
  now: string;
  onEdit: () => void;
}

export default function RoutineCard({ routine, now, onEdit }: Props) {
  // The newest plan, even if it only starts tomorrow.
  const plan = routine.plans[routine.plans.length - 1];
  const { streak, best, done, planned } = sumUp(routine, now);
  const startsTomorrow = plan.from > dayOf(now) && !plan.paused;

  return (
    <li className="rt-card">
      <div className="rt-routine-head">
        <div>
          <h4>
            {plan.title}
            {plan.paused && <span className="rt-tag">Paused</span>}
          </h4>
          <p className="rt-note">
            {formatDays(plan.days)}, {formatSpan(plan)}
            {startsTomorrow && ' (from tomorrow)'}
          </p>
        </div>
        <button
          type="button"
          className="ct-btn-ghost"
          onClick={onEdit}
          aria-label={`Edit ${plan.title}`}
        >
          Edit
        </button>
      </div>
      <div className="rt-routine-body">
        <History routine={routine} now={now} />
        <dl>
          <div>
            <dt>In a row</dt>
            <dd>{streak}</dd>
          </div>
          <div>
            <dt>Best</dt>
            <dd>{best}</dd>
          </div>
          <div>
            <dt>Last 30 days</dt>
            <dd>
              {done}
              <small> of {planned}</small>
            </dd>
          </div>
        </dl>
      </div>
    </li>
  );
}
