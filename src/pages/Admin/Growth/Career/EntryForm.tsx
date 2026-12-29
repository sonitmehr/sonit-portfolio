import { useState } from 'react';
import { DIFFICULTY_OPTIONS } from '../../../../lib/difficulty';
import type { Category } from '../../categories';
import EntryDialog from '../../EntryDialog';
import { SelectField, TextArea, TextField } from '../../fields';
import Switch from '../../Switch';
import {
  KINDS,
  LEVELS,
  linksOf,
  PRIORITIES,
  STATUSES,
  writeLinks,
  type Entry,
  type EntryDetails,
  type EntryType,
} from './entries';

const TEXTS = {
  skill: { word: 'skill', example: 'TypeScript' },
  learning_goal: { word: 'goal', example: 'Finish the system design course' },
  milestone: { word: 'milestone', example: 'Promoted to senior engineer' },
};

interface Props {
  type: EntryType;
  /** Left out for a new one. */
  entry?: Entry;
  categories: Category[];
  onSave: (details: EntryDetails) => void;
  onDelete: () => void;
  onClose: () => void;
}

/** Adds, changes or deletes a skill, a goal or a milestone. */
export default function EntryForm(props: Props) {
  const { type, entry, categories, onSave, onDelete, onClose } = props;
  const { word, example } = TEXTS[type];
  const [form, setForm] = useState<EntryDetails>({
    title: entry?.title ?? '',
    notes: entry?.notes ?? '',
    isPublic: Boolean(entry?.isPublic),
    category: entry?.category ?? categories[0].id,
    status: entry?.status ?? 'not_started',
    difficulty: entry?.difficulty ?? 'moderate',
    links: entry ? writeLinks(linksOf(entry)) : '',
    proficiencyLevel: entry?.proficiencyLevel ?? 'beginner',
    description: entry?.description ?? '',
    priority: entry?.priority ?? 'medium',
    deadline: entry?.deadline ?? '',
    milestoneType: entry?.milestoneType ?? 'achievement',
    company: entry?.company ?? '',
    date: entry?.date ?? '',
  });
  /** What a field needs to show and change one of the details. */
  const field = (name: Exclude<keyof EntryDetails, 'isPublic'>) => ({
    value: form[name],
    onChange: (value: string) => setForm({ ...form, [name]: value }),
  });

  return (
    <EntryDialog
      title={entry ? `Edit ${word}` : `Add a ${word}`}
      action={entry ? 'Save' : `Add ${word}`}
      onSave={() => onSave(form)}
      question={entry && `Delete “${entry.title}”?`}
      onDelete={entry && onDelete}
      onClose={onClose}
    >
      <TextField label="Title" {...field('title')} placeholder={example} required />
      {type === 'learning_goal' && <TextArea label="Description" {...field('description')} />}
      {type === 'milestone' ? (
        <>
          <div className="md-pair">
            <SelectField label="Kind" {...field('milestoneType')} options={KINDS} />
            <TextField label="Date" {...field('date')} type="date" />
          </div>
          <TextField label="Company" {...field('company')} />
        </>
      ) : (
        <>
          <div className="md-pair">
            <SelectField
              label="Category"
              {...field('category')}
              options={categories.map(({ id, label }) => [id, label] as const)}
            />
            <SelectField label="Status" {...field('status')} options={STATUSES[type]} />
          </div>
          <div className="md-pair">
            {type === 'skill' ? (
              <SelectField label="Level" {...field('proficiencyLevel')} options={LEVELS} />
            ) : (
              <SelectField label="Priority" {...field('priority')} options={PRIORITIES} />
            )}
            <SelectField
              label="Difficulty"
              {...field('difficulty')}
              options={DIFFICULTY_OPTIONS.map(({ value, label }) => [value, label] as const)}
            />
          </div>
          {type === 'learning_goal' && (
            <TextField label="Deadline" {...field('deadline')} type="date" />
          )}
          <TextArea
            label="Links"
            {...field('links')}
            placeholder="React docs https://react.dev"
            hint="One per line, each with a name in front."
          />
        </>
      )}
      <TextArea label="Notes" {...field('notes')} />
      <Switch
        checked={form.isPublic}
        onChange={(isPublic) => setForm({ ...form, isPublic })}
        note="Visitors can see it on /career."
      >
        Public
      </Switch>
    </EntryDialog>
  );
}
