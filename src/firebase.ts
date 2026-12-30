// Uses Firestore Lite (plain REST, no realtime client) to keep the portfolio
// small. Always import this module dynamically: see loadFirebase in track.ts.
import {
  addDoc,
  collection,
  doc,
  getCount,
  getDoc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  where,
  type QueryConstraint,
} from 'firebase/firestore/lite';
import type { StoredCard } from './cards/cards';
import app, { databaseId } from './lib/firebaseApp';
import type { PageSettings, StoredGame } from './gaming/games';
import type { BlogPost, Portfolio, Profile } from './types';

const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

async function list<T>(name: string): Promise<T[]> {
  const snapshot = await getDocs(collection(db, name));
  return snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as T);
}

const pageSettings = async (slug: string) =>
  (await getDoc(doc(db, 'publicPages', slug))).data() as PageSettings | undefined;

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

/** Published posts, newest first, and whether the cards page is on. */
export async function fetchBlog() {
  const [snapshot, cardsPage] = await Promise.all([
    getDocs(query(collection(db, 'blogPosts'), where('isPublic', '==', true))),
    // The blog works without it.
    getDoc(doc(db, 'publicPages', 'credit-cards')).catch(() => undefined),
  ]);
  const posts = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as BlogPost);
  return {
    posts: posts.sort((a, b) => b.date.localeCompare(a.date)),
    // Like every page, it is on until the admin switches it off.
    cardsOpen: cardsPage?.data()?.enabled !== false,
  };
}

const publicGames = (...filters: QueryConstraint[]) =>
  query(collection(db, 'gamingProgress'), where('isPublic', '==', true), ...filters);

/** Everything the admin has published to /gaming, plus the page's own settings. */
export async function fetchGaming() {
  const goals = query(collection(db, 'publicShowcase'), where('routeSlug', '==', 'gaming'));
  const read = async (from: ReturnType<typeof publicGames>) =>
    (await getDocs(from)).docs.map((d) => ({ ...d.data(), id: d.id }) as StoredGame);
  // The page works without its settings and the bucket list goals, but not without games.
  const [settings, showcase, games] = await Promise.all([
    pageSettings('gaming').catch(() => undefined),
    read(goals).catch(() => []),
    read(publicGames()),
  ]);
  return { settings, showcase, games };
}

/** The home page only needs two numbers, so it counts instead of loading every game. */
export async function fetchGamingSummary() {
  const count = async (...filters: QueryConstraint[]) =>
    (await getCount(publicGames(...filters))).data().count;
  const [settings, platinums, finished] = await Promise.all([
    pageSettings('gaming'),
    count(where('platform', '==', 'psn'), where('trophies.platinum', '==', 1)),
    count(where('status', '==', 'completed')),
  ]);
  return { enabled: settings?.enabled !== false, platinums, finished };
}

/** The credit and debit cards the admin has published, plus the page's own settings. */
export async function fetchCards() {
  const published = query(collection(db, 'creditCards'), where('isPublic', '==', true));
  // The page works without its settings, but not without cards.
  const [settings, snapshot] = await Promise.all([
    pageSettings('credit-cards').catch(() => undefined),
    getDocs(published),
  ]);
  const cards = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as StoredCard);
  return { settings, cards: cards.sort(byOrder) };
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

/** The topic pages that are on in Admin > Page builder. */
export async function fetchPublicPages(): Promise<PublicPage[]> {
  type Raw = Partial<PublicPage> & { enabled?: boolean; title?: string };
  const snapshot = await getDocs(collection(db, 'publicPages'));
  return snapshot.docs
    .map((d) => ({ ...(d.data() as Raw), slug: d.id }))
    .filter((page) => page.enabled)
    .map(({ slug, ...page }) => ({
      slug,
      label: page.label || page.title || slug,
      icon: page.icon || '🔗',
      description: page.description || '',
      order: page.order ?? 99,
    }))
    .sort((a, b) => a.order - b.order);
}

export async function logAnalytics(name: string, params?: Record<string, string>) {
  if (!import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) return;
  const { getAnalytics, isSupported, logEvent } = await import('firebase/analytics');
  if (await isSupported()) logEvent(getAnalytics(app), name, params);
}
