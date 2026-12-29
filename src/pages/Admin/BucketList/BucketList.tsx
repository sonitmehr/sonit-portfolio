import { useState } from 'react';
import { DIFFICULTY_OPTIONS, hardestFirst } from '../../../lib/difficulty';
import { plural } from '../../../utils';
import { useCategories } from '../categories';
import { SelectField } from '../fields';
import { formatFullDate } from '../Growth/format';
import Icon from '../Icon';
import Loading from '../Loading';
import Thumb from '../Thumb';
import { useCollection } from '../useCollection';
import { useNotice } from '../useNotice';
import GoalForm from './GoalForm';
import { deleteGoal, PRIORITIES, saveGoal, type Goal } from './goals';
import './BucketList.css';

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

function GoalRow({ goal, onTick, onEdit }: { goal: Goal; onTick: () => void; onEdit: () => void }) {
  const isDone = goal.status === 'completed';
  return (
    <li className={`bl-goal ${isDone ? 'is-done' : ''}`}>
      <label className="bl-tick">
        <span className="md-sr">Done: {goal.title}</span>
        <input type="checkbox" checked={isDone} onChange={onTick} />
      </label>
      <button type="button" className="md-row md-hover" onClick={onEdit} aria-haspopup="dialog">
        <span className="md-sr">Edit</span>
        <span className="md-row-text">
          <span className="md-row-title">{goal.title}</span>
          <span className="md-note">{describe(goal)}</span>
          {goal.location && <span className="md-note">{goal.location}</span>}
          {goal.description && <span className="bl-description">{goal.description}</span>}
        </span>
        {goal.imageUrl && <Thumb src={goal.imageUrl} icon="checklist" className="bl-picture" />}
      </button>
    </li>
  );
}

/** Admin > Bucket list. */
export default function BucketList() {
  const categories = useCategories('bucketList');
  const { items: goals, failed } = useCollection<Goal>('bucketList');
  const [picked, setPicked] = useState<string>();
  const [status, setStatus] = useState<Status>('all');
  const [visibility, setVisibility] = useState<Visibility>('all');
  const [order, setOrder] = useState<Order>('createdAt');
  const [editing, setEditing] = useState<Goal | 'new'>();
  const { notice, save } = useNotice();

  if (!goals) return <Loading failed={failed} />;

  const category = picked ?? categories[0].id;
  const inCategory = goals.filter((goal) => goal.category === category);
  const shown = inCategory
    .filter(
      (goal) => status === 'all' || (goal.status === 'completed') === (status === 'completed'),
    )
    .filter((goal) => visibility === 'all' || Boolean(goal.isPublic) === (visibility === 'public'))
    .sort(ORDERS[order]);
  const publicCount = inCategory.filter(({ isPublic }) => isPublic).length;
  const edited = editing === 'new' ? undefined : editing;

  const iconOf = (id: string) => categories.find((c) => c.id === id)?.icon ?? '📌';
  const store = (goal: Goal | undefined, change: Partial<Goal>, done: string) =>
    save(saveGoal(goal, change, iconOf(change.category ?? goal!.category)), done);

  const tick = (goal: Goal) => {
    const isDone = goal.status !== 'completed';
    store(
      goal,
      {
        status: isDone ? 'completed' : 'todo',
        completedAt: isDone ? new Date().toISOString() : null,
      },
      isDone ? 'Marked as done.' : 'Marked as not done yet.',
    );
  };

  return (
    <div className="md md-stack">
      <nav className="md-tabs" aria-label="Categories">
        {categories.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className="md-tab"
            aria-current={category === id || undefined}
            onClick={() => setPicked(id)}
          >
            {label} ({goals.filter((goal) => goal.category === id).length})
          </button>
        ))}
      </nav>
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
            ['private', `Private (${inCategory.length - publicCount})`],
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
        <button type="button" className="md-btn" onClick={() => setEditing('new')}>
          <Icon name="add" />
          Add goal
        </button>
      </div>
      {shown.length > 0 ? (
        <div className="md-card bl-goals">
          <ul className="md-list">
            {shown.map((goal) => (
              <GoalRow
                key={goal.id}
                goal={goal}
                onTick={() => tick(goal)}
                onEdit={() => setEditing(goal)}
              />
            ))}
          </ul>
        </div>
      ) : (
        <p className="md-card">
          {inCategory.length ? 'No goal matches what is picked above.' : 'No goals here yet.'}
        </p>
      )}
      {editing && (
        <GoalForm
          goal={edited}
          category={category}
          categories={categories}
          onSave={(change) => store(edited, change, edited ? 'Goal saved.' : 'Goal added.')}
          onDelete={() => save(deleteGoal(edited!), 'Goal deleted.')}
          onClose={() => setEditing(undefined)}
        />
      )}
      {notice}
    </div>
  );
}
