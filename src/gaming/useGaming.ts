import { useCallback, useEffect, useState } from 'react';
import * as cache from '../lib/cache';
import { loadFirebase } from '../track';
import { byRank, toGame } from './games';

type Stored = Awaited<ReturnType<Awaited<ReturnType<typeof loadFirebase>>['fetchGaming']>>;

// The admin pages clear this key whenever a game changes.
const CACHE = 'topic-gaming';

function read({ settings, showcase, games }: Stored) {
  const key = (item: { title?: string }) => item.title?.toLowerCase().trim();
  const goals = showcase.filter((goal) => goal.isPublic !== false);
  const taken = new Set(goals.map(key));
  const all = [...goals, ...games.filter((game) => !taken.has(key(game)))];
  return { settings, games: all.map(toGame).sort(byRank) };
}

/** Shows the last copy straight away (kept for an hour), then what is published now. */
export function useGaming() {
  const [data, setData] = useState(() => {
    const saved = cache.get(CACHE) as Stored | null;
    return saved?.games ? read(saved) : undefined;
  });
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      const stored = await (await loadFirebase()).fetchGaming();
      setData(read(stored));
      cache.set(CACHE, stored);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);

  return { data, failed, reload };
}
