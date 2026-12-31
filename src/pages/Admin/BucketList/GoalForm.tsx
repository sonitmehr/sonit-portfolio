import { useState } from 'react';
import { DIFFICULTY_OPTIONS } from '../../../lib/difficulty';
import { wholeMoney } from '../../ExpenseTracker/format';
import type { Category } from '../categories';
import EntryDialog from '../EntryDialog';
import { ImageField, SelectField, TextArea, TextField } from '../fields';
import { readAmount } from '../Growth/NetWorth/entries';
import Switch from '../Switch';
import { pageOf, PRIORITIES, type Goal, type GoalDetails } from './goals';

interface Props {
  /** Left out for a new one. */
  goal?: Goal;
  /** Where a new one goes. */
  category: string;
  categories: Category[];
  onSave: (change: Partial<Goal>) => void;
  onDelete: () => void;
  onClose: () => void;
}

/** Adds, changes or deletes a goal. It gets done with its checkbox in the list. */
export default function GoalForm(props: Props) {
  const { goal, category, categories, onSave, onDelete, onClose } = props;
  const [form, setForm] = useState<GoalDetails>({
    title: goal?.title ?? '',
    description: goal?.description ?? '',
    category: goal?.category ?? category,
    difficulty: goal?.difficulty ?? 'moderate',
    priority: goal?.priority ?? 'medium',
    targetDate: goal?.targetDate ?? '',
    imageUrl: goal?.imageUrl ?? '',
    location: goal?.location ?? '',
    featured: Boolean(goal?.featured),
    isPublic: Boolean(goal?.isPublic),
  });
  const [costText, setCostText] = useState(goal?.cost?.toLocaleString('en-IN') ?? '');
  const [inProgress, setInProgress] = useState(goal?.status === 'doing');
  const cost = readAmount(costText);
  const isDone = goal?.status === 'completed';
  const set = (part: Partial<GoalDetails>) => setForm({ ...form, ...part });

  return (
    <EntryDialog
      title={goal ? 'Edit goal' : 'Add a goal'}
      action={goal ? 'Save' : 'Add goal'}
      onSave={() =>
        onSave({
          ...form,
          title: form.title.trim(),
          cost,
          status: isDone ? 'completed' : inProgress ? 'doing' : 'todo',
        })
      }
      question={goal && `Delete “${goal.title}”?`}
      onDelete={goal && onDelete}
      onClose={onClose}
    >
      <TextField
        label="Title"
        value={form.title}
        onChange={(title) => set({ title })}
        placeholder="Visit Kyoto when the cherries bloom"
        required
      />
      <TextArea
        label="Description"
        value={form.description}
        onChange={(description) => set({ description })}
      />
      <TextField
        label="Cost (₹)"
        value={costText}
        onChange={setCostText}
        inputMode="decimal"
        placeholder="1,20,000"
        mistake={Number.isNaN(cost) ? 'An amount only has digits, such as 1,20,000' : ''}
        // The amount as well, to show whether a zero is missing.
        hint={`${cost ? `${wholeMoney.format(cost)}. ` : ''}Only for you, also when the goal is public.`}
      />
      <div className="md-pair">
        <SelectField
          label="Category"
          value={form.category}
          onChange={(picked) => set({ category: picked })}
          options={categories.map(({ id, label }) => [id, label] as const)}
        />
        <SelectField
          label="Difficulty"
          value={form.difficulty}
          onChange={(difficulty) => set({ difficulty })}
          options={DIFFICULTY_OPTIONS.map(({ value, label }) => [value, label] as const)}
        />
      </div>
      <div className="md-pair">
        <SelectField
          label="Priority"
          value={form.priority}
          onChange={(priority) => set({ priority })}
          options={PRIORITIES}
        />
        <TextField
          label="Target date"
          type="date"
          value={form.targetDate}
          onChange={(targetDate) => set({ targetDate })}
        />
      </div>
      <TextField
        label="Location"
        value={form.location}
        onChange={(location) => set({ location })}
        placeholder="Chikkaballapur, Karnataka"
      />
      <ImageField
        label="Address of a picture"
        value={form.imageUrl}
        onChange={(imageUrl) => set({ imageUrl })}
      />
      <div>
        {!isDone && (
          <Switch checked={inProgress} onChange={setInProgress}>
            In progress
          </Switch>
        )}
        <Switch checked={form.featured} onChange={(featured) => set({ featured })}>
          Highlight
        </Switch>
        <Switch
          checked={form.isPublic}
          onChange={(isPublic) => set({ isPublic })}
          note={`Visitors can see it on /${pageOf(form.category)}.`}
        >
          Public
        </Switch>
      </div>
    </EntryDialog>
  );
}
