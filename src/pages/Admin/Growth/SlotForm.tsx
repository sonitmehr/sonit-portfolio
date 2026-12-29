import { useState } from 'react';
import type { Slot, Time } from '../../../../functions/shared.mjs';
import { formatDate, formatSpan } from './format';
import FormDialog from '../FormDialog';
import TimeFields from './TimeFields';

interface Props {
  slot: Slot;
  /** Gets nothing when it goes back to the planned time. */
  onSave: (time?: Time) => void;
  onClose: () => void;
}

const toMs = (time: string) => Date.parse(`1970-01-02T${time}Z`);

const isSame = (a: Time, b: Time) => a.start === b.start && a.end === b.end;

/** Changes the time of a routine on a single day. */
export default function SlotForm({ slot, onSave, onClose }: Props) {
  const { day, plan, start, end, moved, missed } = slot;
  const [time, setTime] = useState<Time>({ start, end });
  const isMistaken = time.start === time.end;

  const change = (part: Partial<Time>) => {
    const next = { ...time, ...part };
    // A new start takes the end along, so it lasts as long as before.
    if (part.start && time.start && time.end) {
      const shifted = toMs(time.end) + toMs(part.start) - toMs(time.start);
      next.end = new Date(shifted).toISOString().slice(11, 16);
    }
    setTime(next);
  };

  return (
    <FormDialog title={`${plan.title}, ${formatDate(day)}`} onClose={onClose}>
      {(close) => (
        <form
          className="md-form"
          onSubmit={(event) => {
            event.preventDefault();
            onSave(isSame(time, plan) ? undefined : time);
            close();
          }}
        >
          <TimeFields {...time} onChange={change} />
          {isMistaken ? (
            <p className="md-message is-failed" role="alert">
              It has to end later than it starts.
            </p>
          ) : (
            <p className="md-note">
              Only for this day. The plan was {formatSpan(plan)}, which stays on record.
              {missed && ' Saving ticks it again.'}
            </p>
          )}
          <div className="md-dialog-actions">
            {moved && (
              <div className="md-dialog-more">
                <button
                  type="button"
                  className="md-btn"
                  onClick={() => {
                    onSave();
                    close();
                  }}
                >
                  Back to {formatSpan(plan)}
                </button>
              </div>
            )}
            <button
              type="submit"
              className="md-btn is-filled"
              disabled={isMistaken || isSame(time, slot)}
            >
              Save
            </button>
          </div>
        </form>
      )}
    </FormDialog>
  );
}
