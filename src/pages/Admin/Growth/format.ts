import { addDays, weekdayOf } from '../../../../functions/shared.mjs';

/** Weekdays as numbers, where 0 is Sunday, in the order of a week that starts on Monday. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const nameOfWeekday = (weekday: number) => WEEKDAYS[weekday];

/** "Every day", "Mon–Fri" or "Mon, Wed, Fri". */
export function formatDays(days: number[]) {
  const sorted = WEEK.filter((day) => days.includes(day));
  if (sorted.length === 7) return 'Every day';
  const inARow = sorted.every((day, i) => day === WEEK[WEEK.indexOf(sorted[0]) + i]);
  if (inARow && sorted.length > 2) {
    return `${nameOfWeekday(sorted[0])}–${nameOfWeekday(sorted[sorted.length - 1])}`;
  }
  return sorted.map(nameOfWeekday).join(', ');
}

/** "6:30 am", or "4 pm" on the hour. */
export function formatTime(time: string) {
  const [hours, minutes] = time.split(':');
  const hour = Number(hours) % 12 || 12;
  return `${minutes === '00' ? hour : `${hour}:${minutes}`} ${Number(hours) < 12 ? 'am' : 'pm'}`;
}

/** "6–7 am" or "11:30 am – 1 pm". */
export function formatSpan({ start, end }: { start: string; end: string }) {
  const [from, to] = [formatTime(start), formatTime(end)];
  return from.slice(-2) === to.slice(-2) ? `${from.slice(0, -3)}–${to}` : `${from} – ${to}`;
}

const dayAndMonth = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** "Sat 26 Dec". */
export const formatDate = (day: string) =>
  `${nameOfWeekday(weekdayOf(day))} ${dayAndMonth.format(new Date(day))}`;

/** "Today", "Yesterday", or undefined for any other day. */
export function nameOfDay(day: string, today: string) {
  if (day === today) return 'Today';
  return day === addDays(today, -1) ? 'Yesterday' : undefined;
}
