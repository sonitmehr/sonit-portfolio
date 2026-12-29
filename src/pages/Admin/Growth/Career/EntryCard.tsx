import { useState, type FormEvent, type ReactNode } from 'react';
import { clock, dayOf } from '../../../../../functions/shared.mjs';
import { DIFFICULTY_OPTIONS } from '../../../../lib/difficulty';
import { TextField } from '../../fields';
import Icon from '../../Icon';
import { formatFullDate } from '../format';
import {
  KINDS,
  LEVELS,
  linksOf,
  nameOf,
  PRIORITIES,
  STATUSES,
  type Entry,
  type Step,
} from './entries';

const join = (parts: unknown[]) => parts.filter(Boolean).join(', ');

/** What there is to do for a goal, each with a tick. */
function Steps({ steps, onChange }: { steps: Step[]; onChange: (steps: Step[]) => void }) {
  const [title, setTitle] = useState('');

  const add = (event: FormEvent) => {
    event.preventDefault();
    onChange([...steps, { title: title.trim(), completed: false }]);
    setTitle('');
  };

  return (
    <div>
      <ul>
        {steps.map((step, i) => (
          <li key={i} className="ce-step">
            <label className="md-check">
              <input
                type="checkbox"
                checked={step.completed}
                onChange={() =>
                  onChange(steps.map((s, n) => (n === i ? { ...s, completed: !s.completed } : s)))
                }
              />
              {step.title}
            </label>
            <button
              type="button"
              className="md-icon-btn"
              onClick={() => onChange(steps.filter((_, n) => n !== i))}
              aria-label={`Remove ${step.title}`}
            >
              <Icon name="close" />
            </button>
          </li>
        ))}
      </ul>
      <form className="ce-add" onSubmit={add}>
        <TextField label="New step" value={title} onChange={setTitle} required />
        <button type="submit" className="md-btn is-tonal">
          Add
        </button>
      </form>
    </div>
  );
}

interface Props {
  entry: Entry;
  /** The name of its category. */
  category?: string;
  onEdit: () => void;
  onFinish: () => void;
  onPublish: () => void;
  onSteps: (steps: Step[]) => void;
}

/** A skill, a goal or a milestone. */
export default function EntryCard(props: Props) {
  const { entry, category, onEdit, onFinish, onPublish, onSteps } = props;
  const { type, title, status, deadline, isPublic, notes, milestones: steps = [] } = entry;
  const isGoal = type === 'learning_goal';
  const isDone = status === 'completed';
  const isOverdue = !isDone && Boolean(deadline) && deadline! < dayOf(clock());
  const finished = steps.filter(({ completed }) => completed).length;
  const links = linksOf(entry);

  const about = {
    skill: [category, entry.proficiencyLevel && `${nameOf(LEVELS, entry.proficiencyLevel)} level`],
    learning_goal: [category, entry.priority && `${nameOf(PRIORITIES, entry.priority)} priority`],
    milestone: [nameOf(KINDS, entry.milestoneType), entry.company],
  }[type];
  const state = [
    type === 'milestone'
      ? entry.date && formatFullDate(entry.date)
      : nameOf(STATUSES[type], status ?? 'not_started'),
    deadline && !isOverdue && `by ${formatFullDate(deadline)}`,
    isPublic && 'public',
  ];

  const facts: [string, ReactNode][] = [
    ['About', entry.description],
    [
      'Difficulty',
      type !== 'milestone' &&
        DIFFICULTY_OPTIONS.find(({ value }) => value === (entry.difficulty ?? 'moderate'))?.label,
    ],
    [
      'Links',
      links.length > 0 && (
        <ul>
          {links.map(({ label, url }, i) => (
            <li key={i}>
              {url ? (
                <a className="md-link" href={url} target="_blank" rel="noreferrer">
                  {label || url}
                </a>
              ) : (
                label
              )}
            </li>
          ))}
        </ul>
      ),
    ],
    ['Notes', notes],
  ];
  const shown = facts.filter(([, value]) => value);

  return (
    <article className="md-card">
      <div className="md-media">
        <div>
          <h2>{title}</h2>
          <p className="md-note">{join(about)}</p>
          <p className="md-note">{join(state)}</p>
          {isOverdue && (
            <p className="md-message is-failed">Overdue since {formatFullDate(deadline!)}</p>
          )}
        </div>
        <button
          type="button"
          className="md-icon-btn"
          onClick={onEdit}
          aria-haspopup="dialog"
          aria-label={`Edit ${title}`}
        >
          <Icon name="edit" />
        </button>
      </div>
      {steps.length > 0 && (
        <div className="ce-progress">
          <p>
            {finished} of {steps.length} steps done
          </p>
          <progress className="md-progress" value={finished} max={steps.length} aria-hidden />
        </div>
      )}
      {(isGoal || shown.length > 0) && (
        <details className="md-more">
          <summary>
            {isGoal ? 'Steps and details' : 'Details'}
            <span className="md-sr"> of {title}</span>
          </summary>
          <div className="md-stack">
            {isGoal && <Steps steps={steps} onChange={onSteps} />}
            <dl className="md-facts">
              {shown.map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </details>
      )}
      <div className="md-actions">
        {type !== 'milestone' && !isDone && (
          <button type="button" className="md-btn" onClick={onFinish}>
            Mark as done<span className="md-sr">: {title}</span>
          </button>
        )}
        <button type="button" className="md-btn" onClick={onPublish}>
          {isPublic ? 'Make private' : 'Make public'}
          <span className="md-sr">: {title}</span>
        </button>
      </div>
    </article>
  );
}
