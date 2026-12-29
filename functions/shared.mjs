// @ts-check
/**
 * When routines happen, and what became of them. The website and the cloud functions both
 * use this file, so the page, the reminders and the calendar always agree.
 *
 * Days are written as "2026-12-28" and moments as "2026-12-28T16:00", on a clock in India.
 * Written like that, they compare as text.
 */

/**
 * @typedef {object} Plan What a routine looks like from a certain day on. A change adds a
 *   plan instead of replacing the last one, so earlier days keep what was true then.
 * @property {string} from The first day it applies.
 * @property {number} savedAt Tells the calendar whether an event is still up to date.
 * @property {string} title
 * @property {number[]} days Weekdays, where 0 is Sunday.
 * @property {string} start Such as "06:00".
 * @property {string} end Earlier than `start` when it ends on the next day.
 * @property {boolean} [paused]
 */

/**
 * @typedef {object} Time
 * @property {string} start Such as "06:00".
 * @property {string} end Earlier than `start` when it ends on the next day.
 */

/**
 * @typedef {object} Routine
 * @property {string} id
 * @property {Plan[]} plans Oldest first.
 * @property {string[]} missed The days it didn't happen. All others count as done.
 * @property {Record<string, Time>} [moved] The days it happened at another time than planned.
 */

/**
 * @typedef {object} Slot One time a routine is planned.
 * @property {string} day
 * @property {Plan} plan
 * @property {string} start The plan's, unless it was moved.
 * @property {string} end
 * @property {string} ends The moment it is over.
 * @property {boolean} moved
 * @property {boolean} missed
 */

export const ZONE = "Asia/Kolkata";

/** How far back a day can be corrected, on the page and in the calendar. */
export const HISTORY_DAYS = 84;

/** Until the admin picks something else: 4 pm, Monday to Friday. */
export const DEFAULT_REMINDER = { time: "16:00", days: [1, 2, 3, 4, 5] };

/** Browsers accept notifications signed with the private half, VAPID_PRIVATE_KEY in functions/.env. */
export const PUSH_KEY = "BEMA6h3WDCSNh4JZLsaK1LgGX2HisMxq4GXMr6fuOUNk8rDMrUAgwbqJU7TwMReW-CBvJZn76bcd7ciuFP8iP0Y";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** India has one time zone and no summer time, so adding 5½ hours is exact. */
export const clock = (date = new Date()) =>
  new Date(date.getTime() + 330 * MINUTE).toISOString().slice(0, 16);

/** @param {string} moment */
export const dayOf = (moment) => moment.slice(0, 10);

/** @param {string} moment */
export const timeOf = (moment) => moment.slice(11);

/** @param {string} day @param {number} count */
export const addDays = (day, count) =>
  new Date(Date.parse(day) + count * DAY).toISOString().slice(0, 10);

/** @param {string} day */
export const weekdayOf = (day) => new Date(day).getUTCDay();

/**
 * Every time a routine is planned from one day to another, oldest first.
 * @param {Pick<Routine, "plans" | "missed" | "moved">} routine
 * @param {string} first
 * @param {string} last
 */
export function slots({ plans, missed, moved = {} }, first, last) {
  /** @type {Slot[]} */
  const found = [];
  const begin = plans[0]?.from ?? last;
  for (let day = first > begin ? first : begin; day <= last; day = addDays(day, 1)) {
    const plan = plans.filter(({ from }) => from <= day).at(-1);
    if (!plan || plan.paused || !plan.days.includes(weekdayOf(day))) continue;
    const { start, end } = moved[day] ?? plan;
    const ends = `${end > start ? day : addDays(day, 1)}T${end}`;
    found.push({ day, plan, start, end, ends, moved: day in moved, missed: missed.includes(day) });
  }
  return found;
}

/**
 * What ended since the last check and counts as done only because nobody unticked it.
 * @param {Routine[]} routines
 * @param {string} checkedAt Empty when nothing was ever checked.
 * @param {string} now
 */
export function findUnchecked(routines, checkedAt, now) {
  // From the day before, because of routines that go past midnight.
  const first = checkedAt && addDays(dayOf(checkedAt), -1);
  return routines
    .flatMap((routine) => slots(routine, first, dayOf(now)).map((slot) => ({ ...slot, routine })))
    .filter(({ ends, missed }) => !missed && ends > checkedAt && ends <= now)
    .sort((a, b) => a.ends.localeCompare(b.ends));
}

/**
 * Every time of a routine that is over, oldest first.
 * @param {Routine} routine
 * @param {string} now
 */
const listOver = (routine, now) => slots(routine, "", dayOf(now)).filter(({ ends }) => ends <= now);

/**
 * How well a routine goes. Only counts what is over.
 * @param {Routine} routine
 * @param {string} now
 */
export function sumUp(routine, now) {
  const over = listOver(routine, now);
  const recent = over.filter(({ day }) => day > addDays(dayOf(now), -30));
  let streak = 0;
  let best = 0;
  for (const { missed } of over) {
    streak = missed ? 0 : streak + 1;
    best = Math.max(best, streak);
  }
  return {
    streak,
    best,
    planned: recent.length,
    done: recent.filter(({ missed }) => !missed).length,
  };
}

/**
 * How often a routine happened since its first day: in total, and in each month, newest first.
 * Only counts what is over.
 * @param {Routine} routine
 * @param {string} now
 */
export function countDays(routine, now) {
  const over = listOver(routine, now);
  /** @param {string} period Such as "2026-12", or "" for all days. */
  const count = (period) => {
    const found = over.filter(({ day }) => day.startsWith(period));
    return { planned: found.length, done: found.filter(({ missed }) => !missed).length };
  };
  const months = [...new Set(over.map(({ day }) => day.slice(0, 7)))].reverse();
  return {
    since: over[0]?.day,
    ...count(""),
    months: months.map((month) => ({ month, ...count(month) })),
  };
}

/**
 * The plans after a change. It applies from today while today's time is still ahead, and
 * from tomorrow after that, so what already happened stays as it was. If today was moved to
 * another time, it keeps that.
 * @param {Plan[]} plans
 * @param {Omit<Plan, "from" | "savedAt">} change
 * @param {string} now
 * @param {Routine["moved"]} [moved]
 */
export function addPlan(plans, change, now, moved) {
  const today = dayOf(now);
  const [current] = slots({ plans, missed: [], moved }, today, today);
  const started = current?.moved || [current, change].some((time) => time && time.start <= timeOf(now));
  const from = started ? addDays(today, 1) : today;
  return [...plans.filter((plan) => plan.from < from), { ...change, from, savedAt: Date.now() }];
}
