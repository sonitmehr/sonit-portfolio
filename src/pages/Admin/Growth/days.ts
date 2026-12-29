import { addDays, dayOf, slots, type Routine } from '../../../../functions/shared.mjs';

/** What became of a routine on each of some days in a row. */
export function listDays(routine: Routine, first: string, count: number, now: string) {
  const today = dayOf(now);
  const planned = new Map(slots(routine, first, today).map((slot) => [slot.day, slot]));
  return Array.from({ length: count }, (_, i) => {
    const day = addDays(first, i);
    const slot = planned.get(day);
    const state = !slot ? 'free' : slot.missed ? 'missed' : slot.ends > now ? 'planned' : 'done';
    return { day, state: day > today ? 'later' : state };
  });
}
