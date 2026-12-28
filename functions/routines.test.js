const test = require("node:test");
const assert = require("node:assert/strict");

// Stands in for the database, Google and the phones' notification service.
const stored = new Map();
let pushes = [];
let calendarRequests = [];
let pushAnswer;
let calendarAnswer;

const merge = (old = {}, change) => {
  const next = { ...old };
  for (const [key, value] of Object.entries(change)) {
    next[key] = value && typeof value === "object" && !Array.isArray(value) ? merge(old[key], value) : value;
  }
  return next;
};
const doc = (path) => ({
  path,
  get: async () => snapshot(path),
  set: async (data, { merge: merging } = {}) => stored.set(path, merging ? merge(stored.get(path), data) : data),
  delete: async () => stored.delete(path),
});
const snapshot = (path) => ({
  id: path.split("/").at(-1),
  exists: stored.has(path),
  data: () => stored.get(path),
  ref: doc(path),
});
const db = {
  doc,
  collection: (name) => ({
    doc: (id) => doc(`${name}/${id}`),
    get: async () => {
      if (stored.has(`${name} fails`)) throw new Error("database down");
      return { docs: [...stored.keys()].filter((key) => key.startsWith(`${name}/`)).map(snapshot) };
    },
  }),
};
const requireAdmin = (request) => {
  if (request.auth?.uid !== "admin") throw new Error("permission-denied");
};
const replace = (name, exports) => {
  const filename = require.resolve(name);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
};
replace("./admin", { db, requireAdmin });
replace("web-push", {
  sendNotification: async ({ endpoint }, payload, options) => {
    pushes.push({ endpoint, ...JSON.parse(payload), options });
    const statusCode = pushAnswer(endpoint);
    if (statusCode !== 201) throw Object.assign(new Error("refused"), { statusCode });
  },
});
replace("google-auth-library", {
  GoogleAuth: class {
    getCredentials = async () => ({ client_email: "site@example.com" });
    request = async (options) => {
      calendarRequests.push(options.method ?? "GET");
      return calendarAnswer(options);
    };
  },
});
process.env.VAPID_PRIVATE_KEY = "private";
const { routineClock, updateRoutineCalendar, testRoutineReminder } = require("./routines");

const GYM = { title: "Gym", days: [0, 1, 2, 3, 4, 5, 6], start: "06:00", end: "07:00", from: "2026-12-26", savedAt: 1 };
const asAdmin = (data) => ({ auth: { uid: "admin" }, data });

function setUp(t, settings = {}) {
  stored.clear();
  pushes = [];
  calendarRequests = [];
  pushAnswer = () => 201;
  calendarAnswer = () => ({ data: {} });
  t.mock.method(console, "error", () => {});
  t.mock.timers.enable({ apis: ["Date"] });
  stored.set("routines/gym", { plans: [GYM] });
  stored.set("growth/settings", settings);
  stored.set("growth/status", { account: "site@example.com" });
  stored.set("pushDevices/phone", { endpoint: "https://web.push.apple.com/1", keys: {}, page: "https://sonitmehrotra.com/admin/growth" });
  /** Lets the clock strike at a time in India. */
  return (moment) => {
    t.mock.timers.setTime(Date.parse(`${moment}:00+05:30`));
    return routineClock.run({});
  };
}

test("reminds once at 4 pm on Monday, about the weekend too", async (t) => {
  const strike = setUp(t, { checkedAt: "2026-12-26T06:30" });
  await strike("2026-12-26T16:00"); // Saturday
  await strike("2026-12-27T16:00"); // Sunday
  await strike("2026-12-28T15:55");
  assert.equal(pushes.length, 0);
  await strike("2026-12-28T16:00");
  await strike("2026-12-28T16:05");
  assert.equal(pushes.length, 1);
  assert.deepEqual(pushes[0].notification, {
    title: "Check your routines",
    body: "Gym (Sat, yesterday, today). Untick what you missed.",
    navigate: "https://sonitmehrotra.com/admin/growth",
  });
  assert.equal(pushes[0].web_push, 8030);
  assert.equal(pushes[0].options.vapidDetails.subject, "https://sonitmehrotra.com");
  // Ignored, so everything was done. The next one only asks about what is new.
  await strike("2026-12-29T16:00");
  assert.equal(pushes[1].notification.body, "Gym (today). Untick what you missed.");
  assert.equal(pushes.length, 2);
});

test("asks on Monday about what came after Friday's reminder", async (t) => {
  const strike = setUp(t);
  stored.set("routines/read", { plans: [{ ...GYM, title: "Read", start: "21:00", end: "21:30", from: "2026-12-24" }] });
  await strike("2026-12-25T16:00");
  await strike("2026-12-28T16:00");
  assert.deepEqual(pushes.map(({ notification }) => notification.body), [
    "Read (yesterday). Untick what you missed.",
    "Read (Fri, Sat, yesterday), Gym (Sat, yesterday, today). Untick what you missed.",
  ]);
});

test("stays quiet when everything is checked, also if something ends soon after", async (t) => {
  const strike = setUp(t, { checkedAt: "2026-12-28T09:00" });
  stored.set("routines/tea", { plans: [{ ...GYM, title: "Tea", start: "16:00", end: "16:20" }] });
  await strike("2026-12-28T16:00");
  await strike("2026-12-28T16:20");
  assert.equal(pushes.length, 0);
  await strike("2026-12-29T16:00");
  assert.match(pushes[0].notification.body, /^Tea \(yesterday\), Gym \(today\)/);
});

test("follows the time and days chosen on the site", async (t) => {
  const strike = setUp(t, { reminder: { time: "20:15", days: [0] } });
  await strike("2026-12-27T16:00");
  assert.equal(pushes.length, 0);
  await strike("2026-12-27T20:15");
  await strike("2026-12-28T20:15");
  assert.equal(pushes.length, 1);
  // A new time later the same day still counts, if there is something new to ask about.
  stored.set("growth/settings", { reminder: { time: "21:00", days: [0, 1] } });
  await strike("2026-12-28T21:00");
  assert.equal(pushes.length, 2);
  // An earlier time doesn't set off another one.
  stored.set("routines/tea", { plans: [{ ...GYM, title: "Tea", start: "20:50", end: "21:05" }] });
  stored.set("growth/settings", { reminder: { time: "20:45", days: [0, 1] } });
  await strike("2026-12-28T21:10");
  assert.equal(pushes.length, 2);
});

test("forgets phones that are gone, and tries again when no phone could be reached", async (t) => {
  const strike = setUp(t);
  stored.set("pushDevices/old", { endpoint: "https://web.push.apple.com/old", keys: {} });
  pushAnswer = (endpoint) => (endpoint.endsWith("old") ? 410 : 503);
  await strike("2026-12-28T16:00");
  assert.deepEqual([...stored.keys()].filter((k) => k.startsWith("push")), ["pushDevices/phone"]);
  assert.match(stored.get("growth/status").reminder.error, /couldn't be sent|doesn't accept/);
  pushAnswer = () => 201;
  await strike("2026-12-28T16:05");
  await strike("2026-12-28T16:10");
  assert.equal(pushes.length, 3);
  assert.deepEqual(stored.get("growth/status").reminder, { handledAt: "2026-12-28T16:05", error: null });
});

test("one phone that fails doesn't make the other ring twice", async (t) => {
  const strike = setUp(t);
  stored.set("pushDevices/tablet", { endpoint: "https://web.push.apple.com/2", keys: {} });
  pushAnswer = (endpoint) => (endpoint.endsWith("2") ? 503 : 201);
  await strike("2026-12-28T16:00");
  await strike("2026-12-28T16:05");
  assert.equal(pushes.length, 2);
});

test("updates the calendar once a night, and retries a failure after an hour", async (t) => {
  const strike = setUp(t, { calendarId: "routines@group.calendar.google.com", checkedAt: "2027-01-01T00:00" });
  const syncs = () => calendarRequests.filter((method) => method === "GET").length;
  await strike("2026-12-28T00:25");
  assert.equal(syncs(), 0);
  await strike("2026-12-28T00:30");
  await strike("2026-12-28T00:35");
  await strike("2026-12-28T16:00");
  assert.equal(syncs(), 1);
  assert.deepEqual(stored.get("growth/status").calendar, { syncedAt: "2026-12-28T00:30", failedAt: null, error: null });

  calendarAnswer = () => { throw Object.assign(new Error("Not Found"), { status: 404 }); };
  await strike("2026-12-29T00:30");
  await strike("2026-12-29T00:35");
  await strike("2026-12-29T01:25");
  assert.equal(syncs(), 2);
  assert.match(stored.get("growth/status").calendar.error, /can't find this calendar/);
  assert.equal(stored.get("growth/status").calendar.syncedAt, "2026-12-28T00:30");
  calendarAnswer = () => ({ data: {} });
  await strike("2026-12-29T01:30");
  await strike("2026-12-29T01:35");
  assert.equal(syncs(), 3);
  assert.equal(stored.get("growth/status").calendar.error, null);
});

test("does nothing in the calendar until one is connected", async (t) => {
  const strike = setUp(t);
  await strike("2026-12-28T00:30");
  assert.equal(calendarRequests.length, 0);
  assert.match((await updateRoutineCalendar.run(asAdmin())).error, /No calendar/);
});

test("a failing reminder doesn't hold up the calendar", async (t) => {
  const strike = setUp(t, { calendarId: "c", reminder: { time: "00:30", days: [1] } });
  stored.set("pushDevices fails", true);
  await assert.rejects(strike("2026-12-28T00:30"), /database down/);
  assert.equal(stored.get("growth/status").calendar.syncedAt, "2026-12-28T00:30");
});

test("notes the address to share the calendar with", async (t) => {
  const strike = setUp(t);
  stored.delete("growth/status");
  await strike("2026-12-28T03:00");
  assert.equal(stored.get("growth/status").account, "site@example.com");
});

test("the buttons work for the admin only", async (t) => {
  const strike = setUp(t, { calendarId: "routines@group.calendar.google.com" });
  await strike("2026-12-28T03:00");
  for (const button of [updateRoutineCalendar, testRoutineReminder]) {
    await assert.rejects(async () => button.run({ data: {} }), /permission-denied/);
    await assert.rejects(async () => button.run({ auth: { uid: "visitor" }, data: {} }), /permission-denied/);
  }
  assert.equal(pushes.length, 0);
  assert.deepEqual(await updateRoutineCalendar.run(asAdmin()), { added: 2, changed: 0, removed: 0 });
  stored.set("growth/status", { reminder: { handledAt: "2026-12-25T16:00", error: "An old problem." } });
  assert.deepEqual(await testRoutineReminder.run(asAdmin({ device: "phone" })), { error: null });
  assert.equal(pushes[0].notification.title, "Reminders work");
  assert.deepEqual(stored.get("growth/status").reminder, { handledAt: "2026-12-25T16:00", error: null });
  assert.match((await testRoutineReminder.run(asAdmin({ device: "gone" }))).error, /isn't signed up/);
  pushAnswer = () => 410;
  assert.match((await testRoutineReminder.run(asAdmin({ device: "phone" }))).error, /doesn't accept notifications/);
});
