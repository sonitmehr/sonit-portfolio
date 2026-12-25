// What the expense tracker keeps in Firestore, where only the admin can read or
// write it (see firestore.rules):
//   expenses/latest  the online copy, saved by the local page and shown by the
//                    live page. Transactions and their categories, never
//                    passwords, PDFs, balances or full account and reference numbers.
//   expenses/budget  monthly limits, edited on either page.
import { deleteDoc, doc, getDoc, getFirestore, setDoc } from 'firebase/firestore/lite';
import { auth } from '../lib/firebase';
import app from '../lib/firebaseApp';
import { isCategory } from './categories';
import type { Budget, ExpenseState, OnlineCopy } from './types';

// Always the live site's database. Local development uses a separate test
// database (VITE_FIRESTORE_DATABASE_ID), which the live page never reads.
const db = getFirestore(app);
const copyRef = doc(db, 'expenses', 'latest');
const budgetRef = doc(db, 'expenses', 'budget');

/** Firestore allows 1 MiB per document; leave room for its own overhead. */
const MAX_BYTES = 900_000;

/** "UPI/123456789012/…" → "UPI/••9012/…" */
const maskNumbers = (text: string) => text.replace(/\d{6,}/g, (d) => `••${d.slice(-4)}`);

/** Picks what goes online, field by field, so nothing new slips in by accident. */
export function toOnlineCopy(state: ExpenseState): OnlineCopy {
  const used = new Set(state.transactions.map((t) => t.source));
  return {
    savedAt: new Date().toISOString(),
    sources: state.sources
      .filter((s) => used.has(s.address))
      .map((s) => ({ address: s.address, name: s.name })),
    transactions: state.transactions.map((t) => ({
      key: t.key,
      source: t.source,
      date: t.date,
      description: maskNumbers(t.description),
      merchant: maskNumbers(t.merchant),
      amount: t.amount,
      direction: t.direction,
      category: t.category,
      categoryBy: maskNumbers(t.categoryBy),
    })),
  };
}

/** Whether two copies show the same thing, whenever they were saved. */
export function sameCopy(a: OnlineCopy, b: OnlineCopy) {
  // Firestore does not keep the order of fields, so compare them one by one.
  const flat = (c: OnlineCopy) =>
    JSON.stringify([
      c.sources.map((s) => [s.address, s.name]),
      c.transactions.map((t) => [
        t.key,
        t.source,
        t.date,
        t.description,
        t.merchant,
        t.amount,
        t.direction,
        t.category,
        t.categoryBy,
      ]),
    ]);
  return flat(a) === flat(b);
}

async function attempt<T>(job: () => Promise<T>): Promise<T> {
  if (!auth.currentUser) {
    throw new Error('Sign in with your admin account to use the live database.');
  }
  try {
    return await job();
  } catch (err) {
    if ((err as { code?: string }).code === 'permission-denied') {
      throw new Error(
        'The live database refused. Its rules may not include the expense tracker yet, or this account is not the admin.',
      );
    }
    throw new Error('Could not reach the live database. Check your connection and try again.');
  }
}

export const onlineCopy = {
  /** Null when nothing has been saved online. */
  load: () =>
    attempt(async () => {
      const snapshot = await getDoc(copyRef);
      return snapshot.exists() ? (snapshot.data() as OnlineCopy) : null;
    }),
  save: async (copy: OnlineCopy) => {
    if (new Blob([JSON.stringify(copy)]).size > MAX_BYTES) {
      throw new Error('There are too many transactions to save online in one go.');
    }
    await attempt(() => setDoc(copyRef, copy));
  },
  remove: () => attempt(() => deleteDoc(copyRef)),
};

export const onlineBudget = {
  /** Empty when no budget has been set. */
  load: () =>
    attempt(async (): Promise<Budget['limits']> => {
      const saved = (await getDoc(budgetRef)).data() as Partial<Budget> | undefined;
      // Skips categories that have since been renamed or removed.
      return Object.fromEntries(
        Object.entries(saved?.limits ?? {}).filter(([id, limit]) => isCategory(id) && limit > 0),
      );
    }),
  save: (limits: Budget['limits']) =>
    attempt(() =>
      setDoc(budgetRef, { limits, updatedAt: new Date().toISOString() } satisfies Budget),
    ),
};
