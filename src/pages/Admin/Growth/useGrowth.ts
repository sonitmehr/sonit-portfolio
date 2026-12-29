import { useCallback, useEffect, useState } from 'react';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import app, { db } from '../../../lib/firebase';
import { clock, type Plan, type Routine, type Time } from '../../../../functions/shared.mjs';

export interface Reminder {
  time: string;
  days: number[];
}

/** What the admin chose, in growth/settings. */
export interface Settings {
  reminder?: Reminder;
  /** Everything that ended before this moment has been checked. */
  checkedAt?: string;
  calendarId?: string;
}

/** What the cloud functions say about themselves, in growth/status. */
export interface Status {
  /** The address to share the calendar with. */
  account?: string;
  calendar?: { syncedAt?: string; error?: string | null };
  reminder?: { error?: string | null };
}

const newestPlan = ({ plans }: Routine) => plans[plans.length - 1];

const routineDoc = (id: string) => doc(db, 'routines', id);

export const saveSettings = (change: Settings) =>
  setDoc(doc(db, 'growth', 'settings'), change, { merge: true });

export const setMissed = (id: string, day: string, missed: boolean) =>
  updateDoc(routineDoc(id), { missed: missed ? arrayUnion(day) : arrayRemove(day) });

/** Gives one day another time, or the planned one again. It then counts as done until unticked. */
export const setTime = (id: string, day: string, time?: Time) =>
  updateDoc(routineDoc(id), {
    [`moved.${day}`]: time ?? deleteField(),
    missed: arrayRemove(day),
  });

export const savePlans = (id: string | undefined, plans: Plan[]) =>
  id
    ? updateDoc(routineDoc(id), { plans })
    : setDoc(doc(collection(db, 'routines')), { plans, missed: [], createdAt: serverTimestamp() });

export const deleteRoutine = (id: string) => deleteDoc(routineDoc(id));

/** Runs one of the cloud functions in functions/routines.js. */
export async function callFunction<Answer>(name: string, data = {}): Promise<Answer> {
  const run = httpsCallable<object, Answer>(getFunctions(app, 'us-central1'), name);
  try {
    return (await run(data)).data;
  } catch {
    throw new Error('The server gave no answer. Please try again in a moment.');
  }
}

/** Everything the Routines tab shows, kept up to date. */
export function useGrowth() {
  const [routines, setRoutines] = useState<Routine[]>();
  const [settings, setSettings] = useState<Settings>();
  const [status, setStatus] = useState<Status>({});
  const [devices, setDevices] = useState<string[]>([]);
  const [saving, setSaving] = useState({ routines: false, settings: false });
  const [problem, setProblem] = useState<string>();

  useEffect(() => {
    const fail = () => setProblem('Your routines couldn’t be loaded. Please try again later.');
    // Also reports when a change has reached the server, and when the server has answered.
    // Without a connection, "nothing found" only means that nobody could be asked.
    const live = { includeMetadataChanges: true };
    const stops = [
      onSnapshot(
        collection(db, 'routines'),
        live,
        ({ docs, metadata }) => {
          const found = docs.map(
            (d) => ({ missed: [], ...d.data(), id: d.id }) as unknown as Routine,
          );
          found.sort((a, b) => newestPlan(a).start.localeCompare(newestPlan(b).start));
          setRoutines((now) => (found.length || !metadata.fromCache ? found : now && []));
          setSaving((now) => ({ ...now, routines: metadata.hasPendingWrites }));
        },
        fail,
      ),
      onSnapshot(
        doc(db, 'growth', 'settings'),
        live,
        (snapshot) => {
          if (!snapshot.exists() && snapshot.metadata.fromCache) return;
          setSettings(snapshot.data() ?? {});
          setSaving((now) => ({ ...now, settings: snapshot.metadata.hasPendingWrites }));
        },
        fail,
      ),
      onSnapshot(doc(db, 'growth', 'status'), (s) => setStatus(s.data() ?? {}), fail),
      onSnapshot(collection(db, 'pushDevices'), (s) => setDevices(s.docs.map((d) => d.id)), fail),
    ];
    return () => stops.forEach((stop) => stop());
  }, []);

  /** Shows a message when something can't be saved. */
  const save = useCallback((write: Promise<unknown>) => {
    setProblem(undefined);
    write.catch(() => setProblem('That couldn’t be saved. Please try again.'));
  }, []);

  return {
    routines,
    settings,
    status,
    devices,
    saving: saving.routines || saving.settings,
    problem,
    save,
  };
}

/** The time in India. Catches up when a phone shows the page again after a while. */
export function useClock() {
  const [now, setNow] = useState(() => clock());
  useEffect(() => {
    const update = () => setNow(clock());
    const timer = setInterval(update, 20_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return now;
}
