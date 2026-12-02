import { useEffect, useState } from 'react';
import seed from '../data/seed.json';
import { loadFirebase } from '../track';
import type { Portfolio } from '../types';
import { whenIdle } from '../utils';

/** Renders seed.json at once, then swaps in Firestore content if it loads. */
export function usePortfolio(): Portfolio {
  const [data, setData] = useState(seed as Portfolio);

  useEffect(() => {
    let active = true;
    const cancel = whenIdle(async () => {
      try {
        const remote = await (await loadFirebase()).fetchPortfolio();
        if (active && remote) setData(remote);
      } catch (error) {
        if (import.meta.env.DEV) console.info('Using bundled seed.json:', error);
      }
    });
    return () => {
      active = false;
      cancel();
    };
  }, []);

  return data;
}
