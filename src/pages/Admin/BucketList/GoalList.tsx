import { useState } from 'react';
import { formatDates } from '../../../blog/useBlog';
import { DIFFICULTY_OPTIONS, hardestFirst } from '../../../lib/difficulty';
import { plural } from '../../../utils';
import { wholeMoney } from '../../ExpenseTracker/format';
import { SelectField } from '../fields';
import { formatFullDate } from '../Growth/format';
import Icon from '../Icon';
import Thumb from '../Thumb';
import { PRIORITIES, type Goal } from './goals';
import type { Trip } from './trips';

type Status = 'all' | 'todo' | 'completed';
type Visibility = 'all' | 'public' | 'private';

const rankOf = ({ priority }: Goal) => PRIORITIES.findIndex(([value]) => value === priority);

const ORDERS = {
  createdAt: (a: Goal, b: Goal) =>
    Date.parse(b.createdAt ?? '1970') - Date.parse(a.createdAt ?? '1970'),
  difficulty: hardestFirst,
  priority: (a: Goal, b: Goal) => rankOf(b) - rankOf(a),
  // Without a date, they come last.
  targetDate: (a: Goal, b: Goal) => (a.targetDate || '9999').localeCompare(b.targetDate || '9999'),
};
type Order = keyof typeof ORDERS;

/** "Challenging, high priority, in progress, by 12 Mar 2027". */
function describe({ difficulty = 'moderate', priority, status, targetDate, ...goal }: Goal) {
  return [
    DIFFICULTY_OPTIONS.find(({ value }) => value === difficulty)?.label,
    priority && `${priority} priority`,
    status === 'doing' && 'in progress',
    targetDate && `by ${formatFullDate(targetDate)}`,
    goal.featured && 'highlighted',
    goal.isPublic && 'public',
  ]
    .filter(Boolean)
    .join(', ');
}

interface RowProps {
  goal: Goal;
  /** When it is on the calendar and not over yet. */
  trip?: Trip;
  onTick: () => void;
  onEdit: () => void;
  onPlan: () => void;
}

function GoalRow({ goal, trip, onTick, onEdit, onPlan }: RowProps) {
  const isDone = goal.status === 'completed';
  const { cost } = goal;
  return (
    <li className={`bl-goal ${isDone ? 'is-done' : ''}`}>
      <label className="bl-tick">
        <span className="md-sr">Done: {goal.title}</span>
        <input type="checkbox" checked={isDone} onChange={onTick} />
      </label>
      <button type="button" className="md-row md-hover" onClick={onEdit} aria-haspopup="dialog">
        <span className="md-sr">Edit</span>
        <span className="md-row-text">
          <span className="bl-title">
            <span className="md-row-title">{goal.title}</span>
            {typeof cost === 'number' && <span>{wholeMoney.format(cost)}</span>}
          </span>
          <span className="md-note">{describe(goal)}</span>
          {trip && <span className="md-note">Planned for {formatDates(trip)}</span>}
          {goal.location && <span className="md-note">{goal.location}</span>}
          {goal.description && <span className="bl-description">{goal.description}</span>}
        </span>
        {goal.imageUrl && <Thumb src={goal.imageUrl} icon="checklist" className="bl-picture" />}
      </button>
      <button
        type="button"
        className={`md-icon-btn ${trip ? 'is-on' : ''}`}
        onClick={onPlan}
        aria-haspopup="dialog"
        aria-label={trip ? `Change the plan for ${goal.title}` : `Add ${goal.title} to calendar`}
        title={trip ? 'Change the plan' : 'Add to calendar'}
      >
        <Icon name={trip ? 'calendarDone' : 'calendarAdd'} />
      </button>
    </li>
  );
}

interface Props {
  /** Those of the open category. */
  goals: Goal[];
  /** Everything planned, soonest first. */
  upcoming: Trip[];
  onAdd: () => void;
  onEdit: (goal: Goal) => void;
  onTick: (goal: Goal) => void;
  /** Opens a trip, or a new one that starts with this. */
  onPlan: (trip: Partial<Trip>) => void;
}

/** The goals of a category, with what to show and in which order. */
export default function GoalList({ goals, upcoming, onAdd, onEdit, onTick, onPlan }: Props) {
  const [status, setStatus] = useState<Status>('all');
  const [visibility, setVisibility] = useState<Visibility>('all');
  const [order, setOrder] = useState<Order>('createdAt');

  const shown = goals
    .filter(
      (goal) => status === 'all' || (goal.status === 'completed') === (status === 'completed'),
    )
    .filter((goal) => visibility === 'all' || Boolean(goal.isPublic) === (visibility === 'public'))
    .sort(ORDERS[order]);
  const publicCount = goals.filter(({ isPublic }) => isPublic).length;

  return (
    <>
      <div className="md-filters">
        <SelectField
          label="Show"
          value={status}
          onChange={setStatus}
          options={[
            ['all', 'All goals'],
            ['todo', 'Not done yet'],
            ['completed', 'Done'],
          ]}
        />
        <SelectField
          label="Visibility"
          value={visibility}
          onChange={setVisibility}
          options={[
            ['all', 'All'],
            ['public', `Public (${publicCount})`],
            ['private', `Private (${goals.length - publicCount})`],
          ]}
        />
        <SelectField
          label="Sort by"
          value={order}
          onChange={setOrder}
          options={[
            ['createdAt', 'Newest first'],
            ['difficulty', 'Hardest first'],
            ['priority', 'Priority'],
            ['targetDate', 'Target date'],
          ]}
        />
      </div>
      <div className="md-head">
        <p className="md-note">{plural(shown.length, 'goal')}</p>
        <button type="button" className="md-btn" onClick={onAdd}>
          <Icon name="add" />
          Add goal
        </button>
      </div>
      {shown.length > 0 ? (
        <div className="md-card bl-list">
          <ul className="md-list">
            {shown.map((goal) => {
              const trip = upcoming.find(({ goalId }) => goalId === goal.id);
              const { id, title, location = '', description = '' } = goal;
              return (
                <GoalRow
                  key={id}
                  goal={goal}
                  trip={trip}
                  onTick={() => onTick(goal)}
                  onEdit={() => onEdit(goal)}
                  onPlan={() => onPlan(trip ?? { goalId: id, title, location, note: description })}
                />
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="md-card">
          {goals.length ? 'No goal matches what is picked above.' : 'No goals here yet.'}
        </p>
      )}
    </>
  );
}
