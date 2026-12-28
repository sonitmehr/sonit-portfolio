/** When the reminder is due, and what it says. */
const { addDays, dayOf, weekdayOf } = require("./shared.mjs");

const HOUR = 60 * 60 * 1000;
const inWords = (options) => {
  const format = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
  return (day) => format.format(new Date(day));
};
const weekday = inWords({ weekday: "short" });
const date = inWords({ day: "numeric", month: "short" });

/**
 * The moment today's reminder was due, up to an hour later. After that it is too late, so
 * picking an earlier time in the settings doesn't set one off at once.
 */
function findDue({ time, days }, now) {
  const due = `${dayOf(now)}T${time}`;
  const late = Date.parse(`${now}Z`) - Date.parse(`${due}Z`);
  return days.includes(weekdayOf(dayOf(now))) && late >= 0 && late < HOUR ? due : undefined;
}

/** "Gym (Sat, Sun, today), Read (yesterday)" */
function listSlots(slots, now) {
  const today = dayOf(now);
  const nameOf = (day) => {
    if (day === today) return "today";
    if (day === addDays(today, -1)) return "yesterday";
    return day > addDays(today, -7) ? weekday(day) : date(day);
  };
  const byRoutine = Map.groupBy(slots, ({ routine }) => routine.id);
  return [...byRoutine.values()]
    .map((times) => {
      const days = times.length > 3 ? `${times.length} days` : times.map(({ day }) => nameOf(day)).join(", ");
      return `${times.at(-1).plan.title} (${days})`;
    })
    .join(", ");
}

const writeReminder = (unchecked, now) => ({
  title: "Check your routines",
  body: `${listSlots(unchecked, now)}. Untick what you missed.`,
});

module.exports = { findDue, writeReminder };
