import { useState } from 'react';
import { addPlan, dayOf, type Routine } from '../../../../functions/shared.mjs';
import DayPicker from './DayPicker';
import DeleteQuestion from './DeleteQuestion';
import FormDialog from './FormDialog';
import { deleteRoutine, savePlans } from './useGrowth';

interface Props {
  /** Left out for a new one. */
  routine?: Routine;
  now: string;
  save: (write: Promise<unknown>) => void;
  onClose: () => void;
}

const BLANK = { title: '', days: [0, 1, 2, 3, 4, 5, 6], start: '06:00', end: '07:00' };

/** Adds, changes, pauses or deletes a routine. */
export default function RoutineForm({ routine, now, save, onClose }: Props) {
  const plans = routine?.plans ?? [];
  const {
    title,
    days,
    start,
    end,
    paused = false,
  } = {
    ...BLANK,
    ...plans[plans.length - 1],
  } as typeof BLANK & { paused?: boolean };
  const [change, setChange] = useState({ title, days, start, end });
  const [deleting, setDeleting] = useState(false);

  const set = (part: Partial<typeof change>) => setChange({ ...change, ...part });

  const store = (paused: boolean) => {
    const next = { ...change, title: change.title.trim(), paused };
    save(savePlans(routine?.id, addPlan(plans, next, now)));
  };

  const [plan] = addPlan(plans, { ...change, paused }, now).slice(-1);
  const startDay = plan.from === dayOf(now) ? 'today' : 'tomorrow';
  const isChanged =
    change.title.trim() !== title ||
    change.start !== start ||
    change.end !== end ||
    [...change.days].sort().join() !== [...days].sort().join();
  const mistake =
    (!change.days.length && 'Pick at least one day.') ||
    (change.start === change.end && 'It has to end later than it starts.');

  return (
    <FormDialog title={routine ? `Edit ${title}` : 'Add a routine'} onClose={onClose}>
      {(close) => (
        <form
          className="ct-form"
          onSubmit={(event) => {
            event.preventDefault();
            store(paused);
            close();
          }}
        >
          {deleting ? (
            <DeleteQuestion
              onKeep={() => setDeleting(false)}
              onDelete={() => {
                save(deleteRoutine(routine!.id));
                close();
              }}
            >
              Delete {title} with its whole history? This can’t be undone. Past events stay in your
              calendar. To take a break, pause it instead.
            </DeleteQuestion>
          ) : (
            <>
              <div className="ct-field">
                <label htmlFor="rt-name">Name</label>
                <input
                  id="rt-name"
                  value={change.title}
                  onChange={(event) => set({ title: event.target.value })}
                  placeholder="Gym"
                  maxLength={60}
                  pattern=".*\S.*"
                  title="Give it a name"
                  autoComplete="off"
                  required
                />
              </div>
              <div className="ct-field">
                <span className="rt-label">Days</span>
                <DayPicker label="Days" days={change.days} onChange={(d) => set({ days: d })} />
              </div>
              <div className="rt-times">
                <div className="ct-field">
                  <label htmlFor="rt-start">From</label>
                  <input
                    id="rt-start"
                    type="time"
                    value={change.start}
                    onChange={(event) => set({ start: event.target.value })}
                    required
                  />
                </div>
                <div className="ct-field">
                  <label htmlFor="rt-end">
                    To{change.end && change.end < change.start && ' (next day)'}
                  </label>
                  <input
                    id="rt-end"
                    type="time"
                    value={change.end}
                    onChange={(event) => set({ end: event.target.value })}
                    required
                  />
                </div>
              </div>
              {mistake ? (
                <p className="rt-message is-failed" role="alert">
                  {mistake}
                </p>
              ) : (
                <p className="rt-note">
                  {routine
                    ? `Changes apply from ${startDay}. Earlier days stay as they are.`
                    : `Starts ${startDay}.`}
                </p>
              )}
              <div className="ct-modal-actions">
                {routine && (
                  <div className="rt-more">
                    <button
                      type="button"
                      className="ct-btn-danger"
                      onClick={() => setDeleting(true)}
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      className="ct-btn-ghost"
                      disabled={Boolean(mistake)}
                      onClick={({ currentTarget: { form } }) => {
                        if (!form?.reportValidity()) return;
                        store(!paused);
                        close();
                      }}
                    >
                      {paused ? 'Resume' : 'Pause'}
                    </button>
                  </div>
                )}
                <button
                  type="submit"
                  className="ct-btn-primary"
                  disabled={Boolean(mistake) || (routine && !isChanged)}
                >
                  {routine ? 'Save' : 'Add routine'}
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </FormDialog>
  );
}
