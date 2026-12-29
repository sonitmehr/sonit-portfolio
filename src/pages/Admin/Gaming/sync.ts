import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import cache from '../../../lib/cache';
import app, { db } from '../../../lib/firebase';
import { plural } from '../../../utils';
import { SOURCES, type Source, type TrackedGame } from './games';

interface Synced {
  synced?: number;
  error?: string;
}

/** Runs something on the server, which may take minutes. */
async function ask<Answer>(name: string, request: object) {
  const run = httpsCallable<object, Answer>(getFunctions(app, 'us-central1'), name, {
    timeout: 540000,
  });
  try {
    return (await run(request)).data;
  } catch (err) {
    // Firebase adds the status, as in "… once more. [400]". Only our own messages are sentences.
    const text = (err as Error).message.replace(/ \[\d+\]$/, '');
    throw new Error(
      text.endsWith('.') ? text : 'The server gave no answer. Please try again in a moment.',
    );
  }
}

/** Syncs Steam and PlayStation, and says how that went. */
export async function syncNow() {
  const { results } = await ask<{ results: Partial<Record<Source, Synced>> }>('triggerGamingSync', {
    platform: 'both',
  });
  cache.clear('topic-gaming');
  const sources = Object.keys(SOURCES) as Source[];
  const text = sources
    .map((source) => {
      const { synced = 0, error } = results[source] ?? {};
      return error
        ? `${SOURCES[source]} failed: ${error.replace(/\.$/, '')}.`
        : `${plural(synced, `${SOURCES[source]} game`)} synced.`;
    })
    .join(' ');
  if (sources.some((source) => results[source]?.error)) throw new Error(text);
  return text;
}

/** Saves the login that is somewhere in a copied page, and syncs with it. */
export async function savePsnLogin(page: string) {
  const { synced = 0, error } = await ask<Synced>('savePsnLogin', { page });
  cache.clear('topic-gaming');
  return { synced, error };
}

/** All games of the account. Only the development server on your own computer answers this. */
export async function findGames(source: Source) {
  const answer = await fetch(`/api/${source}/games`);
  const { games, error } = (await answer.json()) as { games?: TrackedGame[]; error?: string };
  if (!games) throw new Error(error ?? `${SOURCES[source]} gave no answer.`);
  return games;
}

/** The village as it is now, or as it was when the site was put online. */
async function findVillage() {
  // Supercell only answers on your own computer.
  for (const address of ['/api/coc/player', '/icons/gaming/coc/profile.json']) {
    const answer = await fetch(address).catch(() => undefined);
    // The live site answers unknown addresses with its start page.
    if (!answer?.ok || !answer.headers.get('content-type')?.includes('application/json')) continue;
    const { success, game } = (await answer.json()) as { success?: boolean; game?: TrackedGame };
    if (success && game) return { game, isNew: address.startsWith('/api') };
  }
  throw new Error('Clash of Clans couldn’t be loaded. Please try again.');
}

/** Saves the village. What was set by hand stays. */
export async function syncVillage(games: TrackedGame[]) {
  const { game, isNew } = await findVillage();
  const id = game.id || 'coc_barbking';
  const before = games.find((g) => g.id === id || g.platform?.toLowerCase() === 'supercell');
  await setDoc(
    doc(db, 'gamingProgress', id),
    {
      ...game,
      id,
      playtimeHours: 0,
      playtimeMinutes: 0,
      isPublic: before?.isPublic ?? true,
      order: before?.order ?? 0,
      priority: before?.priority || game.priority || 'medium',
      personalNotes: before?.personalNotes || game.personalNotes || '',
      updatedAt: serverTimestamp(),
      ...(!before && { createdAt: serverTimestamp() }),
    },
    { merge: true },
  );
  cache.clear('topic-gaming');
  return isNew
    ? 'Clash of Clans is synced.'
    : 'Clash of Clans is saved from the copy that came with this site.';
}
