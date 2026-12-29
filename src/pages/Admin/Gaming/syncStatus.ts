import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import { plural } from '../../../utils';

interface LastSync {
  syncedAt?: string;
  error?: string | null;
}

/** Written by functions/index.js. The login itself never reaches a browser. */
interface SyncStatus {
  steam?: LastSync;
  psn?: LastSync & { loginUntil?: string };
}

const DAY = 24 * 60 * 60 * 1000;
const WARN_DAYS = 10;

export function useSyncStatus() {
  const [status, setStatus] = useState<SyncStatus>();
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'userStats', 'gamingSync'),
        (snapshot) => setStatus(snapshot.data() ?? {}),
        () => setStatus({}),
      ),
    [],
  );
  return status;
}

/** What is wrong with the PlayStation login, or undefined while all is well. */
export function findIssue({ psn }: SyncStatus) {
  if (!psn?.loginUntil) return 'No PlayStation login is saved yet.';
  if (psn.error) return `The last PlayStation sync failed: ${psn.error}`;
  const days = Math.floor((Date.parse(psn.loginUntil) - Date.now()) / DAY);
  if (days > WARN_DAYS) return undefined;
  return `The PlayStation login runs out ${days > 0 ? `in ${plural(days, 'day')}` : 'any time now'}.`;
}

export const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { dateStyle: 'medium' });

export const describeSync = (sync?: LastSync) =>
  `${sync?.syncedAt ? `on ${formatDay(sync.syncedAt)}` : 'not yet'}${
    sync?.error ? ' (the last try failed)' : ''
  }`;
