import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import cache from '../../../../lib/cache';
import { db } from '../../../../lib/firebase';

export type EntryType = 'skill' | 'learning_goal' | 'milestone';

export interface Step {
  title: string;
  completed: boolean;
}

export interface Link {
  label: string;
  /** Empty when only a name was given. */
  url: string;
}

/** A careerGoals document. Visitors can read it once isPublic is set. */
export interface Entry {
  id: string;
  type: EntryType;
  title: string;
  notes?: string;
  isPublic?: boolean;
  createdAt?: { seconds: number } | null;
  /** The rest is only there for some of the types. */
  category?: string;
  status?: string;
  difficulty?: string;
  resources?: (Link | string)[];
  proficiencyLevel?: string;
  description?: string;
  priority?: string;
  deadline?: string;
  milestones?: Step[];
  milestoneType?: string;
  company?: string;
  date?: string;
}

type Options = readonly (readonly [value: string, text: string])[];

export const LEVELS: Options = [
  ['beginner', 'Beginner'],
  ['intermediate', 'Intermediate'],
  ['advanced', 'Advanced'],
  ['expert', 'Expert'],
];

export const PRIORITIES: Options = [
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
];

export const KINDS: Options = [
  ['promotion', 'Promotion'],
  ['certification', 'Certification'],
  ['company_switch', 'New company'],
  ['achievement', 'Achievement'],
];

export const STATUSES: Record<Exclude<EntryType, 'milestone'>, Options> = {
  skill: [
    ['not_started', 'Not started'],
    ['learning', 'Learning'],
    ['proficient', 'Proficient'],
    ['completed', 'Done'],
  ],
  learning_goal: [
    ['not_started', 'Not started'],
    ['in_progress', 'In progress'],
    ['completed', 'Done'],
  ],
};

export const nameOf = (options: Options, value?: string) =>
  options.find(([option]) => option === value)?.[1] ?? value;

/** Older entries can have links that are only text. */
export const linksOf = ({ resources = [] }: Entry): Link[] =>
  resources.map((link) => (typeof link === 'string' ? { label: link, url: '' } : link));

/** Reads one link per line, such as "React docs https://react.dev". */
const parseLinks = (text: string): Link[] =>
  text.split('\n').flatMap((line) => {
    const url = /https?:\/\/\S+/.exec(line)?.[0] ?? '';
    const label = line.replace(url, '').trim() || url;
    return label ? [{ label, url }] : [];
  });

export const writeLinks = (links: Link[]) =>
  links.map(({ label, url }) => (label === url ? url : `${label} ${url}`.trim())).join('\n');

/** What can be typed in, as text. Which of it is saved depends on the type. */
export type EntryDetails = Record<
  | 'title'
  | 'notes'
  | 'category'
  | 'status'
  | 'difficulty'
  | 'links'
  | 'proficiencyLevel'
  | 'description'
  | 'priority'
  | 'deadline'
  | 'milestoneType'
  | 'company'
  | 'date',
  string
> & { isPublic: boolean };

function pickFields(type: EntryType, details: EntryDetails) {
  const { category, status, difficulty, proficiencyLevel, priority, deadline } = details;
  if (type === 'milestone') {
    const { milestoneType, company, date } = details;
    return { milestoneType, company: company.trim(), date };
  }
  const shared = { category, status, difficulty, resources: parseLinks(details.links) };
  return type === 'skill'
    ? { ...shared, proficiencyLevel }
    : { ...shared, priority, deadline, description: details.description.trim() };
}

const entryDoc = (id: string) => doc(db, 'careerGoals', id);

/** This browser remembers the public page for an hour. */
const forgetPage = () => cache.clear('topic-career');

/** Saves a new entry, or changes the one with this id. */
export async function saveEntry(id: string | undefined, type: EntryType, details: EntryDetails) {
  const entryId = id ?? `career_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(
    entryDoc(entryId),
    {
      type,
      title: details.title.trim(),
      notes: details.notes.trim(),
      isPublic: details.isPublic,
      ...pickFields(type, details),
      updatedAt: serverTimestamp(),
      ...(!id && {
        createdAt: serverTimestamp(),
        completedAt: null,
        ...(type !== 'milestone' && { imageUrl: '' }),
        ...(type === 'learning_goal' && { milestones: [] }),
      }),
    },
    { merge: true },
  );
  forgetPage();
}

export async function changeEntry(id: string, change: Pick<Entry, 'isPublic' | 'milestones'>) {
  await updateDoc(entryDoc(id), { ...change, updatedAt: serverTimestamp() });
  forgetPage();
}

export async function finishEntry(id: string) {
  await updateDoc(entryDoc(id), {
    status: 'completed',
    completedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  forgetPage();
}

export async function deleteEntry(id: string) {
  await deleteDoc(entryDoc(id));
  forgetPage();
}
