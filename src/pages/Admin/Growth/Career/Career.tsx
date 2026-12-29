import { useState } from 'react';
import { plural } from '../../../../utils';
import { useCategories } from '../../categories';
import Icon from '../../Icon';
import Loading from '../../Loading';
import { useCollection } from '../../useCollection';
import { useNotice } from '../../useNotice';
import EntryCard from './EntryCard';
import EntryForm from './EntryForm';
import {
  changeEntry,
  deleteEntry,
  finishEntry,
  saveEntry,
  type Entry,
  type EntryType,
} from './entries';
import './Career.css';

const WORDS: Record<EntryType, string> = {
  skill: 'skill',
  learning_goal: 'goal',
  milestone: 'milestone',
};

/** The Skills, Goals and Milestones tabs: a list of the entries of one type. */
export default function Career({ type }: { type: EntryType }) {
  const { items, failed } = useCollection<Entry>('careerGoals');
  const categories = useCategories('career');
  const [editing, setEditing] = useState<Entry | 'new'>();
  const { notice, save } = useNotice();

  if (!items) return <Loading failed={failed} />;
  const entries = items
    .filter((entry) => entry.type === type)
    .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
  const done = entries.filter(({ status }) => status === 'completed').length;
  const edited = editing === 'new' ? undefined : editing;
  const word = WORDS[type];
  const total = plural(entries.length, word);

  return (
    <div className="md md-stack">
      <div className="md-head">
        <p className="md-note">
          {type === 'milestone' || !entries.length ? total : `${done} of ${total} done`}
        </p>
        <button type="button" className="md-btn" onClick={() => setEditing('new')}>
          <Icon name="add" />
          Add {word}
        </button>
      </div>
      {!entries.length && <p className="md-card">No {word}s yet.</p>}
      <div className="md-grid">
        {entries.map((entry) => (
          <EntryCard
            key={entry.id}
            entry={entry}
            category={categories.find(({ id }) => id === entry.category)?.label ?? entry.category}
            onEdit={() => setEditing(entry)}
            onFinish={() => save(finishEntry(entry.id), 'Marked as done.')}
            onPublish={() =>
              save(
                changeEntry(entry.id, { isPublic: !entry.isPublic }),
                entry.isPublic ? `The ${word} is private now.` : `The ${word} is public now.`,
              )
            }
            onSteps={(milestones) => save(changeEntry(entry.id, { milestones }))}
          />
        ))}
      </div>
      {editing && (
        <EntryForm
          type={type}
          entry={edited}
          categories={categories}
          onSave={(details) =>
            save(saveEntry(edited?.id, type, details), edited ? 'Saved.' : `The ${word} is added.`)
          }
          onDelete={() => save(deleteEntry(edited!.id), `The ${word} is deleted.`)}
          onClose={() => setEditing(undefined)}
        />
      )}
      {notice}
    </div>
  );
}
