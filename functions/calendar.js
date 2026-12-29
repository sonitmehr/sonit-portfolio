/**
 * Keeps the routines' events in Google Calendar in step with the tracker.
 *
 * Events are made for today and tomorrow only, never for a time that has passed. Older ones
 * are still corrected when a day is ticked or unticked later. Events the site didn't make
 * are never touched.
 */
const { createHash } = require("node:crypto");
const { ZONE, HISTORY_DAYS, addDays, dayOf, slots } = require("./shared.mjs");

const PAGE = "https://sonitmehrotra.com/admin/growth";
const SOURCE = "routines"; // Marks the events that are ours.
const GREY = "8"; // Google's number for the colour "Graphite".
const AS_PLANNED = "planned";

/**
 * Always the same for the same plan. If the user deletes an event in the calendar, Google
 * refuses to make it again, so it stays deleted.
 */
const idOf = (routine, { day, plan }) =>
  createHash("sha256").update(`${routine.id} ${day} ${plan.savedAt}`).digest("hex");

function toEvent(routine, { day, plan, start, end, ends, moved, missed }) {
  const at = (moment) => ({ dateTime: `${moment}:00`, timeZone: ZONE });
  return {
    summary: missed ? `❌ Missed: ${plan.title}` : plan.title,
    description: `Didn't happen? Untick it: ${PAGE}`,
    ...(missed && { colorId: GREY }),
    start: at(`${day}T${start}`),
    end: at(ends),
    extendedProperties: {
      private: {
        source: SOURCE,
        routine: routine.id,
        day,
        plan: String(plan.savedAt),
        time: moved ? `${start}-${end}` : AS_PLANNED,
        missed: String(missed),
        ends,
      },
    },
  };
}

/** What has to change in the calendar, given the events in it that are ours. */
function findChanges(routines, events, now) {
  const changes = [];
  const known = new Set();

  for (const event of events) {
    const ours = event.extendedProperties.private;
    known.add(`${ours.routine} ${ours.day}`);
    const routine = routines.find(({ id }) => id === ours.routine);
    const [slot] = routine ? slots(routine, ours.day, ours.day) : [];
    if (!slot) {
      // Paused or moved to other days. A deleted routine keeps its past events.
      if (routine || ours.ends > now) changes.push({ method: "DELETE", id: event.id });
      continue;
    }
    // null goes back to the calendar's own colour.
    const { start, end, ...rest } = { colorId: null, ...toEvent(routine, slot) };
    const wanted = rest.extendedProperties.private;
    // The first events were made without a `time`.
    if (wanted.plan !== ours.plan || wanted.time !== (ours.time ?? AS_PLANNED)) {
      changes.push({ method: "PATCH", id: event.id, data: { ...rest, start, end } });
    } else if (wanted.missed !== ours.missed) {
      // Without the times, in case the user has moved it in the calendar.
      changes.push({ method: "PATCH", id: event.id, data: rest });
    }
  }

  const today = dayOf(now);
  for (const routine of routines) {
    for (const slot of slots(routine, today, addDays(today, 1))) {
      if (slot.ends > now && !known.has(`${routine.id} ${slot.day}`)) {
        changes.push({ method: "POST", data: { id: idOf(routine, slot), ...toEvent(routine, slot) } });
      }
    }
  }
  return changes;
}

/** Statuses that mean the user got there first: already deleted, or deleted before. */
const HARMLESS = { POST: [409], PATCH: [404, 410], DELETE: [404, 410] };

const statusOf = (err) => err.response?.status ?? err.status;

/** @returns how many events were added, changed and removed. */
async function syncCalendar({ routines, calendarId, now, request }) {
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;

  const events = [];
  let pageToken;
  do {
    const { data } = await request({
      url,
      params: {
        privateExtendedProperty: `source=${SOURCE}`,
        timeMin: `${addDays(dayOf(now), -HISTORY_DAYS)}T00:00:00+05:30`,
        maxResults: 2500,
        ...(pageToken && { pageToken }),
      },
    });
    events.push(...(data.items ?? []));
    pageToken = data.nextPageToken;
  } while (pageToken);

  const done = { POST: 0, PATCH: 0, DELETE: 0 };
  for (const { method, id, data } of findChanges(routines, events, now)) {
    try {
      await request({ url: id ? `${url}/${id}` : url, method, ...(data && { data }) });
      done[method]++;
    } catch (err) {
      if (!HARMLESS[method].includes(statusOf(err))) throw err;
    }
  }
  return { added: done.POST, changed: done.PATCH, removed: done.DELETE };
}

/** Google's refusals in words that say what to do. */
function explain(err) {
  const status = statusOf(err);
  const message = err.response?.data?.error?.message ?? err.message;
  if (status === 404) {
    return "Google can't find this calendar. Check the ID, and that the calendar is shared with the address in step 3.";
  }
  if (status === 403 && /has not been used|is disabled/.test(message)) {
    return "The Google Calendar API is still switched off (step 1). After switching it on, it can take a few minutes.";
  }
  if (status === 403 && /access/i.test(message)) {
    return "The site may only look at this calendar. In its sharing settings, choose “Make changes to events”.";
  }
  return `Google Calendar gave an error: ${message}`;
}

module.exports = { syncCalendar, explain };
