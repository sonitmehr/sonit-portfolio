import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import cache from '../../../lib/cache';
import { db } from '../../../lib/firebase';

/** What can be typed in. */
export interface PageTexts {
  title: string;
  description: string;
  heroImageUrl: string;
  /** For search engines. */
  seoDescription: string;
}

/** A publicPages document. */
export interface PageDoc extends Partial<PageTexts> {
  /** Its address. */
  id: string;
  label?: string;
  icon?: string;
  order?: number;
  enabled?: boolean;
}

export type Page = Required<PageDoc>;

const NEW: Omit<Page, 'id' | 'label'> = {
  title: '',
  description: '',
  heroImageUrl: '',
  seoDescription: '',
  icon: '🔗',
  order: 99,
  enabled: false,
};

/** The pages that come with the site. */
const STANDARD: PageDoc[] = [
  {
    id: 'travel',
    label: 'Travel',
    icon: '✈️',
    order: 1,
    title: 'Travel & Adventures',
    description: "Places I've explored and dream destinations on my bucket list.",
    seoDescription:
      'Explore travel stories, visited countries, and bucket list adventures by Sonit Mehrotra.',
  },
  {
    id: 'gaming',
    label: 'Gaming',
    icon: '🎮',
    order: 2,
    title: 'Gaming Showcase & Trophies',
    description: 'My gaming backlog, completions, platinum trophies, and current playthroughs.',
    seoDescription:
      'Track gaming achievements, trophy collections, and gaming backlog by Sonit Mehrotra.',
  },
  {
    id: 'career',
    label: 'Career',
    icon: '🚀',
    order: 3,
    title: 'Career & Learning Roadmap',
    description: 'Technical skills, certifications, learning goals, and career milestones.',
    seoDescription:
      'Professional growth, skills development roadmap, and tech achievements by Sonit Mehrotra.',
  },
  {
    id: 'credit-cards',
    label: 'Credit Cards',
    icon: '💳',
    order: 4,
    title: 'Credit Card & Rewards Portfolio',
    description: 'My curated card collection, reward strategies, and benefits breakdown.',
    seoDescription:
      'Curated credit card collection, reward point optimizations, and wallet showcase by Sonit Mehrotra.',
  },
];

/** The standard pages with what is saved for them, and the added ones. */
export function listPages(saved: PageDoc[]): Page[] {
  const known = new Map(saved.map((page) => [page.id, page]));
  const added = saved.filter(({ id }) => !STANDARD.some((page) => page.id === id));
  return [...STANDARD, ...added]
    .map((page) => ({
      ...NEW,
      label: page.id,
      // Visitors can open a page unless it was switched off, also one without a document.
      enabled: true,
      ...page,
      ...known.get(page.id),
    }))
    .sort((a, b) => a.order - b.order);
}

const pageDoc = (id: string) => doc(db, 'publicPages', id);

/** Saves a change of one of the pages. */
export async function savePage({ id, ...page }: Page, change: Partial<Page>) {
  await setDoc(pageDoc(id), { ...page, ...change, updatedAt: serverTimestamp() }, { merge: true });
  // This browser remembers the public pages for an hour.
  cache.clearByPrefix('topic-');
}

export const addPage = (id: string) =>
  setDoc(pageDoc(id), {
    ...NEW,
    label: id,
    title: id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
