import { addDays, dayOf, sumUp, weekdayOf, type Routine } from '../../../../functions/shared.mjs';
import Icon from '../Icon';
import { listDays } from './days';
import { formatDate, formatDays, formatSpan } from './format';

const WEEKS = 12;

/** The last twelve weeks as small squares: a column per week, from Monday to Sunday. */
function History({ routine, now }: { routine: Routine; now: string }) {
  const today = dayOf(now);
  const monday = addDays(today, -((weekdayOf(today) + 6) % 7));
  const squares = listDays(routine, addDays(monday, -7 * (WEEKS - 1)), WEEKS * 7, now);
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
  /** Shows all its days. */
  onOpen: () => void;
  onEdit: () => void;
}

export default function RoutineCard({ routine, now, onOpen, onEdit }: Props) {
  // The newest plan, even if it only starts tomorrow.
  const plan = routine.plans[routine.plans.length - 1];
  const { streak, best, done, planned } = sumUp(routine, now);
  const startsTomorrow = plan.from > dayOf(now) && !plan.paused;

  return (
    <li className="md-card md-hover rt-routine" onClick={onOpen}>
      <div className="md-head">
        <div>
          <h3>
            {/* Its clicks reach the card. This way, keyboards and screen readers can open it too. */}
            <button type="button" className="rt-open" aria-haspopup="dialog">
              {plan.title}
            </button>
          </h3>
          <p className="md-note">
            {plan.paused && 'Paused. '}
            {formatDays(plan.days)}, {formatSpan(plan)}
            {startsTomorrow && ' (from tomorrow)'}
          </p>
        </div>
        <button
          type="button"
          className="md-icon-btn"
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
          aria-label={`Edit ${plan.title}`}
        >
          <Icon name="edit" />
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
