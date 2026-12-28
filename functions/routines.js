/**
 * Cloud functions for the routines in Admin > Growth.
 *
 *   routineClock           Every 5 minutes. Sends the reminder when it is due, brings Google
 *                          Calendar up to date once a night, and checks the stocks.
 *   updateRoutineCalendar  Brings the calendar up to date now, for the admin's button.
 *   testRoutineReminder    Sends a notification to a phone that has just been added.
 *
 * One clock does all jobs, because Google charges for every scheduled job after the third.
 */
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onCall } = require("firebase-functions/v2/https");
const { defineString } = require("firebase-functions/params");
const { GoogleAuth } = require("google-auth-library");
const { sendNotification } = require("web-push");
const { db, requireAdmin } = require("./admin");
const { explain, syncCalendar } = require("./calendar");
const { findDue, writeReminder } = require("./reminder");
const { watchStocks } = require("./stocks/watch");
const { DEFAULT_REMINDER, PUSH_KEY, ZONE, clock, dayOf, findUnchecked } = require("./shared.mjs");

const VAPID_PRIVATE_KEY = defineString("VAPID_PRIVATE_KEY");

/** After midnight, so the whole day can still be corrected. */
const NIGHTLY = "00:30";
const HOUR = 60 * 60 * 1000;

const settingsDoc = db.doc("growth/settings"); // Written by the admin.
const statusDoc = db.doc("growth/status"); // Written here, shown to the admin.

const read = async (doc) => (await doc.get()).data() ?? {};
const readRoutines = async () =>
  (await db.collection("routines").get()).docs.map((doc) => ({ missed: [], ...doc.data(), id: doc.id }));

// Signs in as the functions' own service account, which the calendar is shared with.
const google = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/calendar.events"] });

async function updateCalendar(calendarId) {
  const now = clock();
  try {
    const routines = await readRoutines();
    const request = (options) => google.request(options);
    const result = await syncCalendar({ routines, calendarId, now, request });
    await statusDoc.set({ calendar: { syncedAt: now, failedAt: null, error: null } }, { merge: true });
    return result;
  } catch (err) {
    console.error("[routines] Calendar:", err.message);
    const error = explain(err);
    await statusDoc.set({ calendar: { failedAt: now, error } }, { merge: true });
    return { error };
  }
}

/** Sends a notification to a phone. Returns what went wrong, if anything did. */
async function notify(device, { title, body }) {
  const { endpoint, keys, page } = device.data();
  // This form is called Declarative Web Push. iPhones show it even if the site's own code fails.
  const message = { web_push: 8030, notification: { title, body, navigate: page } };
  try {
    await sendNotification({ endpoint, keys }, JSON.stringify(message), {
      vapidDetails: {
        subject: "https://sonitmehrotra.com",
        publicKey: PUSH_KEY,
        privateKey: VAPID_PRIVATE_KEY.value(),
      },
      TTL: 6 * 60 * 60, // Seconds. A phone that is off for longer gets the next one.
      urgency: "high",
      timeout: 20_000,
    });
    return null;
  } catch (err) {
    console.error("[routines] Reminder:", err.statusCode, err.body || err.message);
    if (err.statusCode !== 404 && err.statusCode !== 410) return "The notification couldn't be sent.";
    await device.ref.delete();
    return "This phone doesn't accept notifications any more. Turn the reminder on again.";
  }
}

async function remind(now, settings, status) {
  const due = findDue(settings.reminder ?? DEFAULT_REMINDER, now);
  const { handledAt = "" } = status.reminder ?? {};
  if (!due || handledAt >= due) return;

  // Who ignores a reminder did everything, so the next one only asks about what is new.
  const { checkedAt = "" } = settings;
  const unchecked = findUnchecked(await readRoutines(), checkedAt > handledAt ? checkedAt : handledAt, now);
  const devices = unchecked.length ? (await db.collection("pushDevices").get()).docs : [];
  const errors = await Promise.all(devices.map((device) => notify(device, writeReminder(unchecked, now))));
  // If no phone could be reached, the next run tries again.
  const failed = errors.length > 0 && errors.every(Boolean);
  await statusDoc.set(
    { reminder: { ...(!failed && { handledAt: now }), error: failed ? errors[0] : null } },
    { merge: true }
  );
}

async function updateCalendarAtNight(now, { calendarId }, { calendar = {} }) {
  const due = `${dayOf(now)}T${NIGHTLY}`;
  const anHourAgo = clock(new Date(Date.now() - HOUR));
  if (!calendarId || now < due || calendar.syncedAt >= due || calendar.failedAt > anHourAgo) return;
  await updateCalendar(calendarId);
}

exports.routineClock = onSchedule(
  { schedule: "*/5 * * * *", timeZone: ZONE, memory: "512MiB", maxInstances: 1 },
  async () => {
    const now = clock();
    const [settings, status] = await Promise.all([settingsDoc, statusDoc].map(read));
    const jobs = [remind(now, settings, status), updateCalendarAtNight(now, settings, status), watchStocks(now)];
    if (!status.account) {
      // The address to share the calendar with, for the instructions in the admin.
      jobs.push(google.getCredentials().then(({ client_email: account }) => statusDoc.set({ account }, { merge: true })));
    }
    // One job failing must not stop the others.
    const failed = (await Promise.allSettled(jobs)).filter(({ status: s }) => s === "rejected");
    if (failed.length) throw failed[0].reason;
  }
);

const CALLABLE = { memory: "512MiB", timeoutSeconds: 120 };

exports.updateRoutineCalendar = onCall(CALLABLE, async (request) => {
  requireAdmin(request);
  const { calendarId } = await read(settingsDoc);
  return calendarId ? updateCalendar(calendarId) : { error: "No calendar is connected yet." };
});

exports.testRoutineReminder = onCall(CALLABLE, async (request) => {
  requireAdmin(request);
  const device = await db.collection("pushDevices").doc(String(request.data?.device)).get();
  if (!device.exists) return { error: "This phone isn't signed up any more. Turn the reminder on again." };
  const error = await notify(device, {
    title: "Reminders work",
    body: "You get one like this when there is something to check.",
  });
  // What went wrong before is solved.
  if (!error) await statusDoc.set({ reminder: { error: null } }, { merge: true });
  return { error };
});
