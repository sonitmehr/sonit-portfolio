import { countDays, sumUp, weekdayOf, type Routine } from '../../../../functions/shared.mjs';
import { plural } from '../../../utils';
import { listDays } from './days';
import { WEEK, formatFullDate, formatMonth, nameOfWeekday } from './format';
import FormDialog from '../FormDialog';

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

/** A month as a calendar, with the days it happened filled in. */
function Month({ routine, now, month, done, planned }: MonthProps) {
  // 31 days from the first can reach into the next month.
  const days = listDays(routine, `${month}-01`, 31, now).filter(({ day }) => day.startsWith(month));
  const numberOf = (day: string) => Number(day.slice(8));
  const missed = days.filter(({ state }) => state === 'missed').map(({ day }) => numberOf(day));

  return (
    <li>
      <h3>
        {formatMonth(month)}{' '}
        <span>
          {done} of {planned}
        </span>
      </h3>
      <div
        className="rt-month"
        role="img"
        aria-label={missed.length ? `Missed on ${missed.join(', ')}` : 'Nothing missed'}
      >
        {WEEK.map((weekday) => (
          <small key={weekday}>{nameOfWeekday(weekday)[0]}</small>
        ))}
        {days.map(({ day, state }, i) => (
          <span
            key={day}
            className={`is-${state}`}
            style={i ? undefined : { gridColumnStart: WEEK.indexOf(weekdayOf(day)) + 1 }}
          >
            {numberOf(day)}
          </span>
        ))}
      </div>
    </li>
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
            <ul className="rt-months">
              {months.map((month) => (
                <Month key={month.month} routine={routine} now={now} {...month} />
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
