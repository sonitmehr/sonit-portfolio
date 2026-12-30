import { collection, deleteDoc, doc, setDoc } from 'firebase/firestore';
import { addDays } from '../../../../functions/shared.mjs';
import { formatDates } from '../../../blog/useBlog';
import { db } from '../../../lib/firebase';
import { newDraft, savePost } from '../Blog/posts';

/** What can be typed in. The days have the same names as in a blog post. */
export interface TripDetails {
  title: string;
  /** The first day, such as "2027-01-12". */
  date: string;
  /** The last day. Empty for a single day. */
  endDate: string;
  location: string;
  /** Only for the admin, so it never gets into a blog post. */
  note: string;
}

/** A trip or an event on the calendar. */
export interface Trip extends TripDetails {
  id: string;
  /** The goal it was made from. */
  goalId?: string;
  /** The blog post that was made from it. */
  postId?: string;
}

const lastDay = ({ date, endDate }: Trip) => endDate || date;

/** All by date, those still to come or going on, and those that are over, latest first. */
export function sortTrips(trips: Trip[], today: string) {
  const all = [...trips].sort((a, b) => a.date.localeCompare(b.date));
  return {
    all,
    upcoming: all.filter((trip) => lastDay(trip) >= today),
    past: all.filter((trip) => lastDay(trip) < today).reverse(),
  };
}

/** This month, the next three, and every later one with something planned. */
export function listMonths(plannedDays: string[], today: string) {
  const first = `${today.slice(0, 7)}-01`;
  // From the first of a month, 31 days always lead into the next one.
  const next = [0, 1, 2, 3].map((i) => addDays(first, 31 * i));
  const months = [...next, ...plannedDays.filter((day) => day >= first)].map((day) =>
    day.slice(0, 7),
  );
  return [...new Set(months)].sort();
}

/** A month in words, such as "Concert, 23 Jan 2027; Goa, 29 Jan – 1 Feb 2027". */
export const describeMonth = (trips: Trip[], month: string) =>
  trips
    .filter((trip) => trip.date.slice(0, 7) <= month && month <= lastDay(trip).slice(0, 7))
    .map((trip) => `${trip.title}, ${formatDates(trip)}`)
    .join('; ') || 'Nothing planned';

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** "now", "today", "tomorrow" or "in 14 days". */
export function formatWhen({ date }: Trip, today: string) {
  if (date < today) return 'now';
  return relative.format((Date.parse(date) - Date.parse(today)) / 86_400_000, 'day');
}

/** Saves a new trip, or changes the one with this id. */
export async function saveTrip(id: string | undefined, change: Partial<Trip>) {
  const now = new Date().toISOString();
  const trip = id ? doc(db, 'trips', id) : doc(collection(db, 'trips'));
  await setDoc(
    trip,
    { ...change, ...(!id && { createdAt: now }), updatedAt: now },
    { merge: true },
  );
}

export const deleteTrip = (id: string) => deleteDoc(doc(db, 'trips', id));

/** Makes a blog draft with the name, days and place of a trip. */
export async function createDraft({ id, title, date, endDate, location }: Trip) {
  const postId = await savePost(undefined, { ...newDraft(), title, date, endDate, location });
  await saveTrip(id, { postId });
}
