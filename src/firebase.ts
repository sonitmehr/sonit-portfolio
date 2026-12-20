// Uses Firestore Lite (plain REST, no realtime client) to keep the portfolio
// small. Always import this module dynamically: see loadFirebase in track.ts.
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore/lite';
import app, { databaseId } from './lib/firebaseApp';
import type { BucketCategory, BucketItem, Portfolio, Profile } from './types';

const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

async function list<T>(name: string): Promise<T[]> {
  const snapshot = await getDocs(collection(db, name));
  return snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as T);
}

const byOrder = (a: { order?: number }, b: { order?: number }) => (a.order ?? 99) - (b.order ?? 99);

/** Returns null when the portfolio has not been seeded yet. */
export async function fetchPortfolio(): Promise<Portfolio | null> {
  const profile = await getDoc(doc(db, 'portfolio', 'profile'));
  if (!profile.exists()) return null;
  const [stats, inventory, gear, quests, campaign, passives, trophies] = await Promise.all([
    list<Portfolio['stats'][number]>('stats'),
    list<Portfolio['inventory'][number]>('inventory'),
    list<Portfolio['gear'][number]>('gear'),
    list<Portfolio['quests'][number]>('quests'),
    list<Portfolio['campaign'][number]>('campaign'),
    list<Portfolio['passives'][number]>('passives'),
    list<Portfolio['trophies'][number]>('trophies'),
  ]);
  return {
    profile: profile.data() as Profile,
    stats: stats.sort(byOrder),
    inventory: inventory.sort(byOrder),
    gear: gear.sort(byOrder),
    quests: quests.sort(byOrder),
    campaign,
    passives: passives.sort(byOrder),
    trophies: trophies.sort(byOrder),
  };
}

/** Public bucket list items and the categories the admin page defines. */
export async function fetchBucketList() {
  const [categories, items] = await Promise.all([
    getDoc(doc(db, 'config', 'categories')),
    getDocs(query(collection(db, 'bucketList'), where('isPublic', '==', true))),
  ]);
  return {
    categories: (categories.data()?.bucketList ?? []) as BucketCategory[],
    items: items.docs.map((d) => ({ ...d.data(), id: d.id }) as BucketItem),
  };
}

export interface RecruitMessage {
  name: string;
  email: string;
  company?: string;
  message: string;
}

export async function sendMessage(message: RecruitMessage) {
  await addDoc(collection(db, 'messages'), { ...message, createdAt: serverTimestamp() });
}

export interface PublicPage {
  slug: string;
  label: string;
  icon: string;
  description: string;
  order: number;
}

/** Enabled topic pages, read from the same places the admin dashboard writes. */
export async function fetchPublicPages(): Promise<PublicPage[]> {
  type Raw = Partial<PublicPage> & { enabled?: boolean; title?: string };
  const toPages = (entries: [string, Raw][]) =>
    entries
      .filter(([, page]) => page.enabled)
      .map(([slug, page]) => ({
        slug,
        label: page.label || page.title || slug,
        icon: page.icon || '🔗',
        description: page.description || '',
        order: page.order ?? 99,
      }))
      .sort((a, b) => a.order - b.order);

  const snapshot = await getDocs(collection(db, 'publicPages'));
  const pages = toPages(snapshot.docs.map((d) => [d.id, d.data() as Raw]));
  if (pages.length) return pages;
  const site = await getDoc(doc(db, 'config', 'site'));
  return toPages(Object.entries((site.data()?.publicRoutes ?? {}) as Record<string, Raw>));
}

export async function logAnalytics(name: string, params?: Record<string, string>) {
  if (!import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) return;
  const { getAnalytics, isSupported, logEvent } = await import('firebase/analytics');
  if (await isSupported()) logEvent(getAnalytics(app), name, params);
}
