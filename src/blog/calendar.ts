import type { BlogPost } from '../types';
import { plural } from '../utils';

const DAY = 86_400_000;
const toDay = (time: number) => new Date(time).toISOString().slice(0, 10);
const monthName = new Intl.DateTimeFormat('en-GB', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

type Days = Pick<BlogPost, 'date' | 'endDate'>;

/** How many days a post covers, counting the last one. */
export const tripLength = ({ date, endDate }: Days) =>
  (Date.parse(endDate || date) - Date.parse(date)) / DAY + 1;

/** Every day out, such as "2026-12-13", with the post about it. */
export function findDaysOut<Post extends Days>(posts: Post[]) {
  const days = new Map<string, Post>();
  // Longest first, so a short trip during a longer one keeps its own days.
  for (const post of [...posts].sort((a, b) => tripLength(b) - tripLength(a))) {
    for (let i = 0; i < tripLength(post); i++) {
      days.set(toDay(Date.parse(post.date) + i * DAY), post);
    }
  }
  return days;
}

export type Month = ReturnType<typeof findMonths>[number];

/** The months that have a day out, newest first. */
export function findMonths(days: Map<string, BlogPost>) {
  const ids = [...new Set([...days.keys()].map((day) => day.slice(0, 7)))].sort().reverse();
  return ids.map((id) => {
    const [year, month] = id.split('-').map(Number);
    const first = new Date(Date.UTC(year, month - 1));
    const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return {
      id,
      name: monthName.format(first),
      /** Weekdays before the 1st, in weeks that start on Monday. */
      offset: (first.getUTCDay() + 6) % 7,
      /** One entry per day of the month: its post, if it was a day out. */
      days: Array.from({ length }, (_, i) => days.get(`${id}-${String(i + 1).padStart(2, '0')}`)),
    };
  });
}

/** "15 days on 7 trips in the last 12 months", or undefined without any. */
export function sumUpYear(days: Map<string, BlogPost>, today = toDay(Date.now())) {
  const yearAgo = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
  const recent = [...days].filter(([day]) => day > yearAgo && day <= today);
  if (!recent.length) return undefined;
  const trips = new Set(recent.map(([, post]) => post)).size;
  return `${plural(recent.length, 'day')} on ${plural(trips, 'trip')} in the last 12 months`;
}
