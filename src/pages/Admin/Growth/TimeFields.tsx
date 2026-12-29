import type { Time } from '../../../../functions/shared.mjs';

interface Props extends Time {
  onChange: (part: Partial<Time>) => void;
}

/** From when to when. */
export default function TimeFields({ start, end, onChange }: Props) {
  return (
    <div className="rt-times">
      <div className="ct-field">
        <label htmlFor="rt-start">From</label>
        <input
          id="rt-start"
          type="time"
          value={start}
          onChange={(event) => onChange({ start: event.target.value })}
          required
        />
      </div>
      <div className="ct-field">
        <label htmlFor="rt-end">To{end && end < start && ' (next day)'}</label>
        <input
          id="rt-end"
          type="time"
          value={end}
          onChange={(event) => onChange({ end: event.target.value })}
          required
        />
      </div>
    </div>
  );
}
