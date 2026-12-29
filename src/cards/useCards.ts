import { useEffect, useState } from 'react';
import * as cache from '../lib/cache';
import { loadFirebase } from '../track';
import { toCard } from './cards';

type Stored = Awaited<ReturnType<Awaited<ReturnType<typeof loadFirebase>>['fetchCards']>>;

// The admin pages clear this key whenever a card or the page changes.
const CACHE = 'topic-credit-cards';

const read = ({ settings, cards }: Stored) => ({ settings, cards: cards.map(toCard) });

/** Shows the last copy straight away (kept for an hour), then what is published now. */
export function useCards() {
  const [data, setData] = useState(() => {
    const saved = cache.get(CACHE) as Stored | null;
    return saved?.cards ? read(saved) : undefined;
  });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadFirebase()
      .then((firebase) => firebase.fetchCards())
      .then((stored) => {
        cache.set(CACHE, stored);
        if (active) setData(read(stored));
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);

  return { data, failed };
}
