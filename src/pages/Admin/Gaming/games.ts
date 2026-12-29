import { deleteDoc, doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { PLATFORMS, type StoredGame } from '../../../gaming/games';
import cache from '../../../lib/cache';
import { hardestFirst } from '../../../lib/difficulty';
import { db } from '../../../lib/firebase';

type Time = { seconds: number } | string | null;

/** A gamingProgress document, with what only the admin uses. */
export interface TrackedGame extends StoredGame {
  priority?: string;
  difficulty?: string;
  rating?: number | null;
  steamAppId?: number;
  psnCommunicationId?: string;
  createdAt?: Time;
  updatedAt?: Time;
}

export const STATUSES = [
  ['in_progress', 'Playing now'],
  ['completed', 'Completed'],
  ['not_started', 'Backlog'],
] as const;
export type Status = (typeof STATUSES)[number][0];

/** Older games can also be "abandoned" or "shelved". Those are in the backlog everywhere. */
export const statusOf = ({ status }: TrackedGame): Status =>
  status === 'in_progress' || status === 'completed' ? status : 'not_started';

export const PRIORITIES = [
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
] as const;

export const PLATFORM_OPTIONS = [
  ...Object.entries(PLATFORMS).map(([id, { label }]) => [id, label] as const),
  ['other', 'Other'] as const,
];

export const TROPHIES = ['platinum', 'gold', 'silver', 'bronze'] as const;

// ── Orders of the list ──

/** Seconds since 1970. Older games have their times as text. */
const seconds = (time?: Time) =>
  (typeof time === 'string' ? Date.parse(time) / 1000 : time?.seconds) || 0;

const share = ({ achievementsUnlocked = 0, achievementsTotal = 0 }: TrackedGame) =>
  achievementsTotal > 0 ? achievementsUnlocked / achievementsTotal : 0;

const byTitle = (a: TrackedGame, b: TrackedGame) => (a.title ?? '').localeCompare(b.title ?? '');

export const ORDERS = {
  added: (a: TrackedGame, b: TrackedGame) =>
    seconds(b.createdAt) - seconds(a.createdAt) || byTitle(a, b),
  updated: (a: TrackedGame, b: TrackedGame) => seconds(b.updatedAt) - seconds(a.updatedAt),
  title: byTitle,
  hours: (a: TrackedGame, b: TrackedGame) =>
    (Number(b.playtimeHours) || 0) - (Number(a.playtimeHours) || 0),
  achievements: (a: TrackedGame, b: TrackedGame) => share(b) - share(a),
  rating: (a: TrackedGame, b: TrackedGame) => (b.rating ?? 0) - (a.rating ?? 0),
  difficulty: hardestFirst,
};
export type Order = keyof typeof ORDERS;

// ── Saving ──

const gameDoc = (id: string) => doc(db, 'gamingProgress', id);

/** This browser remembers the public page for an hour. */
const forgetPage = () => cache.clear('topic-gaming');

/** Also notes the day a game was completed, and keeps it for one that already was. */
function changeStatus(status: string, before?: TrackedGame) {
  if (status !== 'completed') return { status, completedAt: null };
  if (before?.status === 'completed') return { status };
  return { status, completedAt: new Date().toISOString() };
}

/** What can be typed in, as text. */
export type GameDetails = Record<
  | 'title'
  | 'platform'
  | 'status'
  | 'genre'
  | 'coverArtUrl'
  | 'priority'
  | 'difficulty'
  | 'playtimeHours'
  | 'rating'
  | 'achievementsUnlocked'
  | 'achievementsTotal'
  | 'personalNotes'
  | (typeof TROPHIES)[number],
  string
> & { isPublic: boolean };

/** Saves a new game, or changes the one from before. */
export async function saveGame(before: TrackedGame | undefined, details: GameDetails) {
  const id = before?.id ?? `game_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const hours = Number(details.playtimeHours) || 0;
  await setDoc(
    gameDoc(id),
    {
      title: details.title.trim(),
      platform: details.platform,
      genre: details.genre.trim(),
      coverArtUrl: details.coverArtUrl,
      playtimeHours: hours,
      playtimeMinutes: Math.round(hours * 60),
      priority: details.priority,
      difficulty: details.difficulty,
      achievementsTotal: Number(details.achievementsTotal) || 0,
      achievementsUnlocked: Number(details.achievementsUnlocked) || 0,
      trophies: Object.fromEntries(TROPHIES.map((kind) => [kind, Number(details[kind]) || 0])),
      rating: details.rating === '' ? null : Number(details.rating),
      personalNotes: details.personalNotes.trim(),
      isPublic: details.isPublic,
      ...changeStatus(details.status, before),
      updatedAt: serverTimestamp(),
      ...(!before && { createdAt: serverTimestamp() }),
    },
    { merge: true },
  );
  forgetPage();
}

export async function deleteGame(id: string) {
  await deleteDoc(gameDoc(id));
  forgetPage();
}

/** Saves many games at once. A batch takes up to 500 of them. */
async function saveAll(changes: [id: string, change: object][]) {
  for (let i = 0; i < changes.length; i += 400) {
    const batch = writeBatch(db);
    for (const [id, change] of changes.slice(i, i + 400)) {
      batch.set(gameDoc(id), change, { merge: true });
    }
    await batch.commit();
  }
  forgetPage();
}

export interface GamesChange {
  status?: Status;
  isPublic?: boolean;
}

/** Leaves "updatedAt" as it is, so that no game changes its place in the list. */
export const changeGames = (games: TrackedGame[], { status, isPublic }: GamesChange) =>
  saveAll(
    games.map((game) => [
      game.id,
      {
        ...(status && changeStatus(status, game)),
        ...(isPublic !== undefined && { isPublic }),
      },
    ]),
  );

// ── Games of an account at Steam or PlayStation ──

export const SOURCES = { steam: 'Steam', psn: 'PlayStation' };
export type Source = keyof typeof SOURCES;

export const isPlayed = ({ playtimeHours = 0, achievementsUnlocked = 0 }: TrackedGame) =>
  playtimeHours > 0 || achievementsUnlocked > 0;

/** The id that a game found there gets here. */
export const idOf = (source: Source, { steamAppId, psnCommunicationId }: TrackedGame) =>
  `${source}_${source === 'steam' ? steamAppId : psnCommunicationId}`;

export const findSaved = (source: Source, found: TrackedGame, games: TrackedGame[]) =>
  games.find(
    (game) => idOf(source, found) === game.id || idOf(source, found) === idOf(source, game),
  );

/** Adds games as private ones. For those that are here already, what was set by hand stays. */
export const importGames = (source: Source, found: TrackedGame[], games: TrackedGame[]) =>
  saveAll(
    found.map((game) => {
      const id = idOf(source, game);
      const before = findSaved(source, game, games);
      const isDone = share(game) === 1 || (source === 'psn' && Boolean(game.trophies?.platinum));
      return [
        id,
        {
          ...game,
          id,
          updatedAt: serverTimestamp(),
          ...(before
            ? {
                status: isDone ? 'completed' : before.status || game.status || 'not_started',
                priority: before.priority || game.priority || 'medium',
                isPublic: Boolean(before.isPublic),
                personalNotes: before.personalNotes || game.personalNotes || '',
                rating: before.rating ?? game.rating ?? null,
                genre: before.genre || game.genre || '',
                order: before.order ?? game.order ?? 99,
                coverArtUrl: before.coverArtUrl || game.coverArtUrl || '',
              }
            : { isPublic: false, createdAt: serverTimestamp() }),
        },
      ];
    }),
  );
