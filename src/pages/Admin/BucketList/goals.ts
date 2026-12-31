import { deleteDoc, doc, setDoc, writeBatch } from 'firebase/firestore';
import cache from '../../../lib/cache';
import { db } from '../../../lib/firebase';
import type { BucketItem } from '../../../types';

/** A bucketList document as the admin sees it. */
export interface Goal extends BucketItem {
  priority?: string;
  /** In rupees. Kept as a Cost and not in the goal, because visitors can read all of a public goal. */
  cost?: number | null;
}

/** What the goal with the same id costs, in rupees. Only the admin can read it. */
export interface Cost {
  id: string;
  amount: number;
}

/** What can be typed in. */
export type GoalDetails = Required<
  Pick<
    Goal,
    | 'title'
    | 'description'
    | 'category'
    | 'difficulty'
    | 'priority'
    | 'targetDate'
    | 'imageUrl'
    | 'location'
    | 'featured'
    | 'isPublic'
  >
>;

export const PRIORITIES = [
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
  ['epic', 'Epic'],
] as const;

const PAGES: Record<string, string> = {
  places: 'travel',
  gaming: 'gaming',
  personal_growth: 'career',
  credit_cards: 'credit-cards',
};

/** The public page that shows the published goals of a category. */
export const pageOf = (category: string) => PAGES[category] ?? category;

/** Brings the goals together with what they cost. */
export function withCosts(goals: Goal[], costs: Cost[] = []): Goal[] {
  const amounts = new Map(costs.map(({ id, amount }) => [id, amount]));
  return goals.map((goal) => ({ ...goal, cost: amounts.get(goal.id) }));
}

/** Public goals have a copy in publicShowcase, which is what visitors' browsers read. */
async function publish(goal: Goal, icon: string) {
  const copy = doc(db, 'publicShowcase', goal.id);
  if (goal.isPublic) {
    const { title, description, category, imageUrl, completedAt, createdAt } = goal;
    await setDoc(
      copy,
      {
        title,
        description: description ?? '',
        sourceType: category,
        sourceId: `bucketList/${goal.id}`,
        routeSlug: pageOf(category),
        icon,
        imageUrl: imageUrl || null,
        featured: false,
        completedAt: completedAt ?? null,
        createdAt: createdAt ?? new Date().toISOString(),
      },
      { merge: true },
    );
  } else {
    await deleteDoc(copy);
  }
  // This browser remembers the public pages for an hour.
  cache.clearByPrefix('topic-');
}

/** Saves a new goal, or changes the one that is given. */
export async function saveGoal(goal: Goal | undefined, change: Partial<Goal>, icon: string) {
  const now = new Date().toISOString();
  const id = goal?.id ?? `item_${Date.now()}`;
  const { cost, ...details } = change;
  const fields = {
    ...details,
    ...(!goal && { completedAt: null, createdAt: now }),
    updatedAt: now,
  };
  const batch = writeBatch(db);
  batch.set(doc(db, 'bucketList', id), fields, { merge: true });
  // Left alone when it stays the same. If the costs didn't load, saving a goal keeps them, too.
  if (cost !== undefined && cost !== (goal?.cost ?? null)) {
    const costDoc = doc(db, 'bucketCosts', id);
    if (cost === null) batch.delete(costDoc);
    else batch.set(costDoc, { amount: cost, updatedAt: now });
  }
  await batch.commit();
  const saved = { ...goal, ...fields, id } as Goal;
  if (saved.isPublic || goal?.isPublic) await publish(saved, icon);
}

/** Takes a goal off its public page. */
export const hideGoal = (id: string) =>
  saveGoal({ id, isPublic: true } as Goal, { isPublic: false }, '');

export async function deleteGoal({ id, isPublic }: Goal) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'bucketList', id));
  batch.delete(doc(db, 'bucketCosts', id));
  if (isPublic) batch.delete(doc(db, 'publicShowcase', id));
  await batch.commit();
  cache.clearByPrefix('topic-');
}
