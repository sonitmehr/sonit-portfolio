import { countDays, sumUp, type Routine } from '../../../../functions/shared.mjs';
import { plural } from '../../../utils';
import FormDialog from '../FormDialog';
import Month from '../Month';
import { listDays } from './days';
import { formatFullDate } from './format';

/** Never 100 while something was missed. */
const percent = (done: number, planned: number) =>
  done === planned ? 100 : Math.min(Math.round((100 * done) / planned), 99);

interface MonthProps {
  routine: Routine;
  now: string;
  month: string;
  done: number;
  planned: number;
}

/** A month with the days it happened filled in. */
function RoutineMonth({ routine, now, month, done, planned }: MonthProps) {
  const days = listDays(routine, `${month}-01`, 31, now);
  const states = new Map(days.map(({ day, state }) => [day, state]));
  const missed = days
    .filter(({ day, state }) => state === 'missed' && day.startsWith(month))
    .map(({ day }) => Number(day.slice(8)));

  return (
    <Month
      month={month}
      note={`${done} of ${planned}`}
      label={missed.length ? `Missed on ${missed.join(', ')}` : 'Nothing missed'}
      propsOf={(day) => ({ className: `is-${states.get(day)}` })}
    />
  );
}

interface Props {
  routine: Routine;
  now: string;
  onClose: () => void;
}

/** How often a routine happened since its first day, in total and month by month. */
export default function Consistency({ routine, now, onClose }: Props) {
  const { title } = routine.plans[routine.plans.length - 1];
  const { since, done, planned, months } = countDays(routine, now);
  const { streak, best } = sumUp(routine, now);

  return (
    <FormDialog title={title} onClose={onClose} readOnly>
      {() =>
        since ? (
          <div className="rt-consistency">
            <div>
              <p className="md-note">You showed up on</p>
              <p className="rt-total">
                <strong>{done}</strong> of {plural(planned, 'day')}
              </p>
              <p className="md-note">
                That’s {percent(done, planned)}% since {formatFullDate(since)}.
              </p>
            </div>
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
                <dt>Missed</dt>
                <dd>{planned - done}</dd>
              </div>
            </dl>
            <p className="rt-key" aria-hidden="true">
              <i className="is-done" /> Done
              <i className="is-missed" /> Missed
            </p>
            <ul className="md-months">
              {months.map((month) => (
                <RoutineMonth key={month.month} routine={routine} now={now} {...month} />
              ))}
            </ul>
          </div>
        ) : (
          <p className="md-note">
            Nothing to count yet. Your days show up here as soon as the first one is over.
          </p>
        )
      }
    </FormDialog>
  );
}
