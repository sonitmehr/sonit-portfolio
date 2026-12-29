import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';

/** All documents of a collection, kept up to date. Undefined until they are there. */
export function useCollection<Item extends { id: string }>(name: string) {
  const [items, setItems] = useState<Item[]>();
  const [failed, setFailed] = useState(false);

  useEffect(
    () =>
      onSnapshot(
        collection(db, name),
        ({ docs }) => setItems(docs.map((d) => ({ ...d.data(), id: d.id }) as Item)),
        (err) => {
          console.warn(`${name} not loaded:`, err);
          setFailed(true);
        },
      ),
    [name],
  );

  return { items, failed };
}
