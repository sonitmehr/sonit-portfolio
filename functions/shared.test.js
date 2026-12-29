const test = require("node:test");
const assert = require("node:assert/strict");
const { addPlan, clock, countDays, findUnchecked, slots, sumUp } = require("./shared.mjs");
const { findDue, writeReminder } = require("./reminder");

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
// 2026-12-28 is a Monday.
const gym = (extra = {}, missed = []) => ({
  id: "gym",
  missed,
  plans: [{ from: "2026-12-21", savedAt: 1, title: "Gym", days: EVERY_DAY, start: "06:00", end: "07:00", ...extra }],
});
const daysOf = (found) => found.map(({ day }) => day.slice(-2)).join(" ");

test("the clock runs on Indian time, whatever the server's", () => {
  assert.equal(clock(new Date("2026-12-27T18:29:59Z")), "2026-12-27T23:59");
  assert.equal(clock(new Date("2026-12-27T18:30:00Z")), "2026-12-28T00:00");
  assert.equal(clock(new Date("2026-12-31T19:00:00Z")), "2027-01-01T00:30");
});

test("a routine is planned on its days, from its first day on", () => {
  assert.equal(daysOf(slots(gym(), "2026-12-01", "2026-12-24")), "21 22 23 24");
  assert.equal(daysOf(slots(gym({ days: [1, 3, 5] }), "", "2026-12-31")), "21 23 25 28 30");
  assert.equal(daysOf(slots(gym({ paused: true }), "", "2026-12-31")), "");
  assert.equal(daysOf(slots({ plans: [], missed: [] }, "", "2026-12-31")), "");
  assert.equal(slots(gym(), "2026-12-28", "2026-12-28")[0].ends, "2026-12-28T07:00");
  assert.equal(slots(gym({ start: "23:00", end: "06:30" }), "2026-12-31", "2026-12-31")[0].ends, "2027-01-01T06:30");
});

test("a change never rewrites what already happened", () => {
  const { plans } = gym();
  const later = { title: "Gym", days: [1, 3, 5], start: "18:00", end: "19:00" };

  // 4 pm: today's gym at 6 am is over, so the change starts tomorrow.
  const changed = addPlan(plans, later, "2026-12-28T16:00");
  assert.equal(changed.at(-1).from, "2026-12-29");
  assert.equal(daysOf(slots({ plans: changed, missed: [] }, "2026-12-26", "2027-01-02")), "26 27 28 30 01");
  // Changing it again the same day replaces that plan, and still leaves today alone.
  const again = addPlan(changed, { ...later, start: "20:00", end: "21:00" }, "2026-12-28T17:00");
  assert.deepEqual(again.map(({ from, start }) => [from, start]), [["2026-12-21", "06:00"], ["2026-12-29", "20:00"]]);

  // 5 am: today's gym is still ahead, so the change starts today.
  assert.equal(addPlan(plans, { ...later, start: "07:00" }, "2026-12-28T05:00").at(-1).from, "2026-12-28");
  // 10 am, with an evening routine moved to a time that has passed: starts tomorrow.
  const evening = gym({ start: "21:00", end: "21:30" }).plans;
  assert.equal(addPlan(evening, { ...later, start: "06:00" }, "2026-12-28T10:00").at(-1).from, "2026-12-29");
  // A first plan.
  assert.equal(addPlan([], later, "2026-12-28T16:00")[0].from, "2026-12-28");
  assert.equal(addPlan([], { ...later, start: "06:00" }, "2026-12-28T16:00")[0].from, "2026-12-29");
});

test("one day at another time, with the planned time still on record", () => {
  const moved = { "2026-12-28": { start: "17:00", end: "18:00" } };
  const routine = { ...gym(), moved };
  const [sunday, monday] = slots(routine, "2026-12-27", "2026-12-28");
  assert.deepEqual([sunday.start, sunday.ends, sunday.moved], ["06:00", "2026-12-27T07:00", false]);
  assert.deepEqual([monday.start, monday.end, monday.ends, monday.moved], ["17:00", "18:00", "2026-12-28T18:00", true]);
  assert.deepEqual([monday.plan.start, monday.plan.end], ["06:00", "07:00"]);
  const late = { ...gym(), moved: { "2026-12-28": { start: "23:30", end: "00:30" } } };
  assert.equal(slots(late, "2026-12-28", "2026-12-28")[0].ends, "2026-12-29T00:30");

  // The 4 pm reminder doesn't ask about 5 pm. The next one does, also when the morning was checked.
  assert.equal(findUnchecked([routine], "2026-12-28T08:00", "2026-12-28T16:00").length, 0);
  assert.equal(daysOf(findUnchecked([routine], "2026-12-28T08:00", "2026-12-29T05:00")), "28");
  assert.equal(sumUp(routine, "2026-12-28T16:00").planned, 7);
  assert.equal(sumUp(routine, "2026-12-28T18:00").planned, 8);

  // A change of the routine leaves the moved day alone, also when both times are still ahead.
  const change = { title: "Gym", days: EVERY_DAY, start: "08:00", end: "09:00" };
  const plans = addPlan(routine.plans, change, "2026-12-28T05:00", moved);
  assert.equal(plans.at(-1).from, "2026-12-29");
  assert.equal(slots({ plans, missed: [], moved }, "2026-12-28", "2026-12-28")[0].plan.start, "06:00");
});

test("only what is over and not unticked needs a check", () => {
  const read = { ...gym({ title: "Read", start: "21:00", end: "21:30" }), id: "read" };
  const names = (routines, checkedAt, now) =>
    findUnchecked(routines, checkedAt, now).map(({ day, plan }) => `${plan.title} ${day.slice(-2)}`).join(", ");

  // Checked on Friday at 4 pm. Monday at 4 pm asks for the weekend too, but not for tonight.
  assert.equal(names([gym(), read], "2026-12-25T16:00", "2026-12-28T16:00"), "Read 25, Gym 26, Read 26, Gym 27, Read 27, Gym 28");
  assert.equal(names([gym({}, ["2026-12-27", "2026-12-28"])], "2026-12-25T16:00", "2026-12-28T16:00"), "Gym 26");
  assert.equal(names([gym()], "2026-12-28T08:00", "2026-12-28T16:00"), "");
  assert.equal(names([gym({ from: "2026-12-27" })], "", "2026-12-28T06:59"), "Gym 27");
  // Past midnight: the check at 11 pm didn't cover a night that ended at 6 am.
  const sleep = gym({ title: "Sleep", start: "22:30", end: "06:00" });
  assert.equal(names([sleep], "2026-12-27T23:00", "2026-12-28T16:00"), "Sleep 27");
  assert.equal(names([sleep], "2026-12-28T07:00", "2026-12-28T16:00"), "");
});

test("streaks count only what is over", () => {
  assert.deepEqual(sumUp(gym(), "2026-12-28T05:00"), { streak: 7, best: 7, planned: 7, done: 7 });
  assert.deepEqual(sumUp(gym({}, ["2026-12-26"]), "2026-12-28T16:00"), { streak: 2, best: 5, planned: 8, done: 7 });
  assert.deepEqual(sumUp(gym({}, ["2026-12-28"]), "2026-12-28T16:00"), { streak: 0, best: 7, planned: 8, done: 7 });
  assert.deepEqual(sumUp(gym({ from: "2026-12-29" }), "2026-12-28T16:00"), { streak: 0, best: 0, planned: 0, done: 0 });
  assert.equal(sumUp(gym({ from: "2026-01-01" }), "2026-12-28T16:00").planned, 30);
});

test("all days since the first one are counted, in total and per month", () => {
  const weekdays = gym({ from: "2026-10-18", days: [1, 2, 3, 4, 5] }, ["2026-10-27", "2026-12-07", "2026-12-28"]);
  assert.deepEqual(countDays(weekdays, "2026-12-28T16:00"), {
    since: "2026-10-19", // It was added on a Sunday.
    planned: 51,
    done: 48,
    months: [
      { month: "2026-12", planned: 20, done: 18 },
      { month: "2026-11", planned: 21, done: 21 },
      { month: "2026-10", planned: 10, done: 9 },
    ],
  });
  // Today only counts once it is over, also when it was missed or moved to a later time.
  assert.equal(countDays(weekdays, "2026-12-28T06:59").planned, 50);
  const moved = { "2026-12-28": { start: "17:00", end: "18:00" } };
  assert.equal(countDays({ ...gym(), moved }, "2026-12-28T16:00").done, 7);
  assert.equal(countDays({ ...gym(), moved }, "2026-12-28T18:00").done, 8);

  // A break isn't counted, and a month without anything in it is left out.
  const [plan] = gym({ from: "2026-09-29" }).plans;
  const plans = [plan, { ...plan, from: "2026-10-02", paused: true }, { ...plan, from: "2026-12-27" }];
  assert.deepEqual(countDays({ id: "gym", plans, missed: ["2026-10-20"] }, "2026-12-28T16:00").months, [
    { month: "2026-12", planned: 2, done: 2 },
    { month: "2026-10", planned: 1, done: 1 },
    { month: "2026-09", planned: 2, done: 2 },
  ]);
  // A night belongs to the day it starts on.
  const sleep = gym({ from: "2026-11-30", start: "22:30", end: "06:00" });
  assert.deepEqual(countDays(sleep, "2026-12-01T07:00").months, [{ month: "2026-11", planned: 1, done: 1 }]);
  // Nothing is over yet.
  assert.deepEqual(countDays(gym({ from: "2026-12-29" }), "2026-12-28T16:00"), { since: undefined, planned: 0, done: 0, months: [] });
});

test("the reminder is due on its days, for an hour from its time", () => {
  const weekdays = { time: "16:00", days: [1, 2, 3, 4, 5] };
  assert.equal(findDue(weekdays, "2026-12-28T15:59"), undefined);
  assert.equal(findDue(weekdays, "2026-12-28T16:00"), "2026-12-28T16:00");
  assert.equal(findDue(weekdays, "2026-12-28T16:59"), "2026-12-28T16:00");
  assert.equal(findDue(weekdays, "2026-12-28T17:00"), undefined);
  assert.equal(findDue(weekdays, "2026-12-27T16:00"), undefined); // Sunday
  assert.equal(findDue({ ...weekdays, days: [] }, "2026-12-28T16:00"), undefined);
  assert.equal(findDue({ ...weekdays, time: "23:55" }, "2026-12-28T23:55"), "2026-12-28T23:55");
});

test("the reminder names what to check, and when it was", () => {
  const now = "2026-12-28T16:00";
  const read = { ...gym({ title: "Read", start: "21:00", end: "21:30" }), id: "read" };
  const write = (routines, checkedAt) => writeReminder(findUnchecked(routines, checkedAt, now), now).body;
  assert.equal(write([gym()], "2026-12-27T16:00"), "Gym (today). Untick what you missed.");
  assert.equal(write([gym(), read], "2026-12-26T10:00"), "Read (Sat, yesterday), Gym (yesterday, today). Untick what you missed.");
  assert.equal(write([gym()], ""), "Gym (8 days). Untick what you missed.");
  const weekly = gym({ title: "Call home", days: [0], from: "2026-12-07" });
  assert.equal(write([weekly], ""), "Call home (13 Dec, 20 Dec, yesterday). Untick what you missed.");
});
