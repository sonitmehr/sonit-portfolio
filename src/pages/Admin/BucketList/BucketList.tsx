import { useState } from 'react';
import { dayOf } from '../../../../functions/shared.mjs';
import { useCategories } from '../categories';
import { useClock } from '../Growth/useGrowth';
import Loading from '../Loading';
import { useCollection } from '../useCollection';
import { useNotice } from '../useNotice';
import Calendar from './Calendar';
import GoalForm from './GoalForm';
import GoalList from './GoalList';
import { deleteGoal, saveGoal, type Goal } from './goals';
import TripForm from './TripForm';
import { deleteTrip, saveTrip, sortTrips, type Trip } from './trips';
import './BucketList.css';

/** Admin > Bucket list. */
export default function BucketList() {
  const categories = useCategories('bucketList');
  const { items: goals, failed } = useCollection<Goal>('bucketList');
  const { items: trips, failed: tripsFailed } = useCollection<Trip>('trips');
  const today = dayOf(useClock());
  /** Undefined while the calendar is open. */
  const [category, setCategory] = useState<string>();
  const [editing, setEditing] = useState<Goal | 'new'>();
  const [planning, setPlanning] = useState<Partial<Trip>>();
  const { notice, show, save } = useNotice();

  if (!goals) return <Loading failed={failed} />;

  const sorted = sortTrips(trips ?? [], today);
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
      <nav className="md-tabs bl-tabs" aria-label="Parts of this page">
        <button
          type="button"
          className="md-tab"
          aria-current={!category || undefined}
          onClick={() => setCategory(undefined)}
        >
          Calendar
        </button>
        {categories.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className="md-tab"
            aria-current={category === id || undefined}
            onClick={() => setCategory(id)}
          >
            {label} ({goals.filter((goal) => goal.category === id).length})
          </button>
        ))}
      </nav>
      {category && (
        <GoalList
          goals={goals.filter((goal) => goal.category === category)}
          upcoming={sorted.upcoming}
          onAdd={() => setEditing('new')}
          onEdit={setEditing}
          onTick={tick}
          onPlan={setPlanning}
        />
      )}
      {!category &&
        (trips ? (
          <Calendar
            trips={sorted}
            goals={goals}
            today={today}
            show={show}
            save={save}
            onPlan={setPlanning}
            onTick={tick}
          />
        ) : (
          <Loading failed={tripsFailed} />
        ))}
      {editing && (
        <GoalForm
          goal={edited}
          category={category!}
          categories={categories}
          onSave={(change) => store(edited, change, edited ? 'Goal saved.' : 'Goal added.')}
          onDelete={() => save(deleteGoal(edited!), 'Goal deleted.')}
          onClose={() => setEditing(undefined)}
        />
      )}
      {planning && (
        <TripForm
          trip={planning}
          onSave={(details) =>
            save(
              saveTrip(planning.id, planning.id ? details : { ...planning, ...details }),
              planning.id ? 'Plan saved.' : 'Added to your calendar.',
            )
          }
          onDelete={() => save(deleteTrip(planning.id!), 'Taken off your calendar.')}
          onClose={() => setPlanning(undefined)}
        />
      )}
      {notice}
    </div>
  );
}
