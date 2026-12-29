import { WEEK, nameOfWeekday } from './format';

interface Props {
  label: string;
  days: number[];
  onChange: (days: number[]) => void;
}

/** A button for each weekday, from Monday to Sunday. */
export default function DayPicker({ label, days, onChange }: Props) {
  return (
    <div className="rt-days" role="group" aria-label={label}>
      {WEEK.map((day) => (
        <button
          key={day}
          type="button"
          className="md-chip"
          aria-pressed={days.includes(day)}
          onClick={() =>
            onChange(days.includes(day) ? days.filter((d) => d !== day) : [...days, day])
          }
        >
          {nameOfWeekday(day)}
        </button>
      ))}
    </div>
  );
}
