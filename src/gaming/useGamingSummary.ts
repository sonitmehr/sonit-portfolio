import { useEffect, useState } from 'react';
import { loadFirebase } from '../track';
import { whenIdle } from '../utils';

/** What the home page says about /gaming: these numbers at first, then the live ones. */
export function useGamingSummary() {
  const [summary, setSummary] = useState({ enabled: true, platinums: 13, finished: 22 });

  useEffect(
    () =>
      whenIdle(() => {
        loadFirebase()
          .then((firebase) => firebase.fetchGamingSummary())
          .then(setSummary)
          .catch(() => {});
      }),
    [],
  );

  return summary;
}
