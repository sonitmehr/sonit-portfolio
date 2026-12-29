const test = require("node:test");
const assert = require("node:assert/strict");
const { explain, syncCalendar } = require("./calendar");
const { addPlan } = require("./shared.mjs");

const refuse = (status, message = String(status)) =>
  Object.assign(new Error(message), { response: { status, data: { error: { message } } } });

/** Behaves like Google Calendar where it matters here. Sources: the API's reference and error pages. */
function pretendCalendar({ pageSize = 2500 } = {}) {
  const events = new Map();
  const calls = [];
  const merge = (old, change) => {
    const next = { ...old };
    for (const [key, value] of Object.entries(change)) {
      if (value === null) delete next[key];
      else next[key] = typeof value === "object" ? merge(old[key] ?? {}, value) : value;
    }
    return next;
  };
  const check = ({ id, start, end, colorId, extendedProperties }) => {
    assert.match(id, /^[a-v0-9]{5,1024}$/);
    assert.notEqual(colorId, null);
    assert.ok(Date.parse(`${end.dateTime}+05:30`) > Date.parse(`${start.dateTime}+05:30`), "ends after it starts");
    assert.equal(start.timeZone, "Asia/Kolkata");
    for (const value of Object.values(extendedProperties?.private ?? {})) assert.equal(typeof value, "string");
  };
  return {
    events,
    calls,
    add: (event) => events.set(event.id, { status: "confirmed", ...event }),
    shown: () =>
      [...events.values()]
        .filter(({ status }) => status !== "cancelled")
        .map(({ summary, start, colorId }) => `${start.dateTime.slice(8, 16)} ${summary}${colorId ? ` [${colorId}]` : ""}`)
        .sort(),
    request: async ({ url, method = "GET", params, data: body }) => {
      calls.push(method);
      const data = body && JSON.parse(JSON.stringify(body));
      const [, calendar, id] = /calendars\/([^/]+)\/events(?:\/(.+))?$/.exec(url);
      if (decodeURIComponent(calendar) !== "routines@group.calendar.google.com") throw refuse(404, "Not Found");
      const event = events.get(id);
      if (method === "GET") {
        const [key, value] = params.privateExtendedProperty.split("=");
        const from = Date.parse(params.timeMin);
        assert.ok(from && params.maxResults <= 2500);
        const found = [...events.values()].filter(
          (e) =>
            e.status !== "cancelled" &&
            e.extendedProperties?.private?.[key] === value &&
            Date.parse(`${e.end.dateTime}+05:30`) > from
        );
        const at = Number(params.pageToken ?? 0);
        const more = at + pageSize < found.length && { nextPageToken: String(at + pageSize) };
        return { data: { items: found.slice(at, at + pageSize), ...more } };
      }
      if (method === "POST") {
        check(data);
        if (events.has(data.id)) throw refuse(409, "The requested identifier already exists.");
        events.set(data.id, { status: "confirmed", ...data });
      } else if (!event || event.status === "cancelled") {
        throw refuse(method === "DELETE" ? 410 : 404);
      } else if (method === "PATCH") {
        assert.ok(!("id" in data));
        events.set(id, merge(event, data));
        check(events.get(id));
      } else {
        event.status = "cancelled";
      }
      return { data: events.get(data?.id ?? id) };
    },
  };
}

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const GYM = { title: "Gym", days: EVERY_DAY, start: "06:00", end: "07:00" };
const newRoutine = (id, plan, from = "2026-12-21") => ({ id, missed: [], plans: [{ savedAt: 1, from, ...plan }] });
const sync = (calendar, routines, now) =>
  syncCalendar({ routines, now, calendarId: "routines@group.calendar.google.com", request: calendar.request });

test("follows a gym routine through missed, corrected, moved, paused and deleted days", async (t) => {
  // Plans saved within the same millisecond would count as one, which only a test can do.
  let savedAt = 1;
  t.mock.method(Date, "now", () => ++savedAt);
  const calendar = pretendCalendar();
  const mine = { id: "dentist", summary: "Dentist", start: { dateTime: "2026-12-29T06:00:00" }, end: { dateTime: "2026-12-29T07:00:00" } };
  calendar.add(mine);
  const gym = newRoutine("gym", GYM);

  // Connected on Monday at 4 pm: nothing is made for this morning.
  assert.deepEqual(await sync(calendar, [gym], "2026-12-28T16:00"), { added: 1, changed: 0, removed: 0 });
  assert.deepEqual(calendar.shown(), ["29T06:00 Dentist", "29T06:00 Gym"]);

  // Each night adds the next day. A second run changes nothing.
  await sync(calendar, [gym], "2026-12-29T00:30");
  assert.deepEqual(await sync(calendar, [gym], "2026-12-29T00:35"), { added: 0, changed: 0, removed: 0 });
  assert.deepEqual(calendar.shown(), ["29T06:00 Dentist", "29T06:00 Gym", "30T06:00 Gym"]);

  // Unticked on Tuesday: that night the event says so, in grey.
  gym.missed = ["2026-12-29"];
  assert.deepEqual(await sync(calendar, [gym], "2026-12-30T00:30"), { added: 1, changed: 1, removed: 0 });
  assert.deepEqual(calendar.shown(), ["29T06:00 Dentist", "29T06:00 ❌ Missed: Gym [8]", "30T06:00 Gym", "31T06:00 Gym"]);

  // Ticked again days later: back to normal.
  gym.missed = [];
  await sync(calendar, [gym], "2026-12-31T00:30");
  assert.ok(calendar.shown().includes("29T06:00 Gym"));

  // Moved to 7 am on Thursday at noon: from Friday on, without touching the past.
  gym.plans = addPlan(gym.plans, { ...GYM, title: "Gym and swim", start: "07:00", end: "08:30" }, "2026-12-31T12:00");
  assert.deepEqual(await sync(calendar, [gym], "2027-01-01T00:30"), { added: 1, changed: 1, removed: 0 });
  assert.deepEqual(calendar.shown().filter((e) => /^(31|01|02)/.test(e)), ["01T07:00 Gym and swim", "02T07:00 Gym and swim", "31T06:00 Gym"]);

  // Paused for a trip: the coming event goes. Resumed: it comes back.
  const before = gym.plans;
  gym.plans = addPlan(before, { ...before.at(-1), paused: true }, "2027-01-01T20:00");
  assert.deepEqual(await sync(calendar, [gym], "2027-01-02T00:30"), { added: 0, changed: 0, removed: 1 });
  gym.plans = addPlan(gym.plans, { ...before.at(-1), paused: false }, "2027-01-02T05:00");
  assert.deepEqual(await sync(calendar, [gym], "2027-01-02T05:05"), { added: 2, changed: 0, removed: 0 });
  assert.deepEqual(calendar.shown().filter((e) => /^0/.test(e)), ["01T07:00 Gym and swim", "02T07:00 Gym and swim", "03T07:00 Gym and swim"]);

  // Deleted: what is over stays, what is to come goes. The dentist was never touched.
  assert.deepEqual(await sync(calendar, [], "2027-01-02T12:00"), { added: 0, changed: 0, removed: 1 });
  assert.ok(calendar.shown().includes("02T07:00 Gym and swim"));
  assert.deepEqual(calendar.events.get("dentist"), { status: "confirmed", ...mine });
});

test("respects what the user does in the calendar", async () => {
  const calendar = pretendCalendar();
  const gym = newRoutine("gym", GYM);
  await sync(calendar, [gym], "2026-12-28T00:30");
  const [monday, tuesday] = [...calendar.events.values()];

  // Moved Monday's to the evening, and missed it: the new time stays.
  monday.start.dateTime = "2026-12-28T18:00:00";
  monday.end.dateTime = "2026-12-28T19:00:00";
  // Deleted Tuesday's: it must not come back.
  tuesday.status = "cancelled";
  gym.missed = ["2026-12-28"];
  await sync(calendar, [gym], "2026-12-28T16:00");
  await sync(calendar, [gym], "2026-12-29T00:30");
  assert.deepEqual(calendar.shown(), ["28T18:00 ❌ Missed: Gym [8]", "30T06:00 Gym"]);
});

test("a day at another time moves its event, and back", async () => {
  const calendar = pretendCalendar();
  const gym = newRoutine("gym", GYM);
  await sync(calendar, [gym], "2026-12-28T00:30");
  // Made by the first version, which didn't store the time. The user had dragged Tuesday's.
  const [monday, tuesday] = [...calendar.events.values()];
  for (const event of [monday, tuesday]) delete event.extendedProperties.private.time;
  tuesday.start.dateTime = "2026-12-29T10:00:00";
  tuesday.end.dateTime = "2026-12-29T11:00:00";
  assert.deepEqual(await sync(calendar, [gym], "2026-12-28T00:35"), { added: 0, changed: 0, removed: 0 });

  gym.moved = { "2026-12-28": { start: "17:00", end: "18:00" } };
  assert.deepEqual(await sync(calendar, [gym], "2026-12-28T09:00"), { added: 0, changed: 1, removed: 0 });
  assert.deepEqual(await sync(calendar, [gym], "2026-12-28T09:05"), { added: 0, changed: 0, removed: 0 });
  assert.deepEqual(calendar.shown(), ["28T17:00 Gym", "29T10:00 Gym"]);
  assert.equal(calendar.events.get(monday.id).end.dateTime, "2026-12-28T18:00:00");

  // Missed after all, then back to the planned time.
  gym.missed = ["2026-12-28"];
  await sync(calendar, [gym], "2026-12-28T20:00");
  assert.deepEqual(calendar.shown(), ["28T17:00 ❌ Missed: Gym [8]", "29T10:00 Gym"]);
  gym.missed = [];
  gym.moved = {};
  await sync(calendar, [gym], "2026-12-28T21:00");
  assert.deepEqual(calendar.shown(), ["28T06:00 Gym", "29T10:00 Gym"]);

  // Connected at noon: this morning's gym is only made because it moved to the evening.
  const later = pretendCalendar();
  await sync(later, [{ ...gym, moved: { "2026-12-28": { start: "17:00", end: "18:00" } } }], "2026-12-28T12:00");
  assert.deepEqual(later.shown(), ["28T17:00 Gym", "29T06:00 Gym"]);
});

test("a change of plan in the morning also corrects that day", async () => {
  const calendar = pretendCalendar();
  const gym = newRoutine("gym", GYM);
  const run = newRoutine("run", { ...GYM, title: "Run" });
  await sync(calendar, [gym, run], "2026-12-28T00:30");
  gym.plans = addPlan(gym.plans, { ...GYM, start: "08:00", end: "09:00" }, "2026-12-28T05:00");
  run.plans = addPlan(run.plans, { ...run.plans[0], paused: true }, "2026-12-28T05:00");
  await sync(calendar, [gym, run], "2026-12-29T00:30");
  assert.deepEqual(calendar.shown(), ["28T08:00 Gym", "29T08:00 Gym", "30T08:00 Gym"]);
});

test("routines past midnight, and marks made in advance", async () => {
  const calendar = pretendCalendar();
  const sleep = newRoutine("sleep", { title: "Sleep", days: EVERY_DAY, start: "23:00", end: "06:00" });
  sleep.missed = ["2026-12-29"];
  await sync(calendar, [sleep], "2026-12-28T00:30");
  assert.deepEqual(calendar.shown(), ["28T23:00 Sleep", "29T23:00 ❌ Missed: Sleep [8]"]);
  assert.equal([...calendar.events.values()][0].end.dateTime, "2026-12-29T06:00:00");
});

test("reads a long history in pages, and corrects it 84 days back", async () => {
  const calendar = pretendCalendar({ pageSize: 7 });
  const gym = newRoutine("gym", GYM, "2026-10-01");
  for (let day = Date.parse("2026-10-01T00:30:00Z"); day <= Date.parse("2026-12-28T00:30:00Z"); day += 86_400_000) {
    await sync(calendar, [gym], new Date(day).toISOString().slice(0, 16));
  }
  assert.equal(calendar.events.size, 90);
  gym.missed = ["2026-10-02", "2026-10-06"]; // 87 and 83 days back
  await sync(calendar, [gym], "2026-12-28T16:00");
  assert.deepEqual(calendar.shown().filter((e) => e.includes("Missed")), ["06T06:00 ❌ Missed: Gym [8]"]);
});

test("explains Google's refusals and keeps unknown ones", async () => {
  const gym = newRoutine("gym", GYM);
  const failing = (err) => syncCalendar({ routines: [gym], now: "2026-12-28T16:00", calendarId: "x", request: async () => { throw err; } });
  for (const [err, expected] of [
    [refuse(404, "Not Found"), /can't find this calendar/],
    [refuse(403, "Google Calendar API has not been used in project 1 before or it is disabled."), /switched off \(step 1\)/],
    [refuse(403, "You need to have writer access to this calendar."), /Make changes to events/],
    [refuse(500, "Backend Error"), /gave an error: Backend Error/],
    [new Error("socket hang up"), /gave an error: socket hang up/],
  ]) {
    await assert.rejects(failing(err), (thrown) => expected.test(explain(thrown)));
  }
});
