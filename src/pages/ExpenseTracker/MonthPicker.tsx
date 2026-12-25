import { monthLabel } from './format';

export default function MonthPicker({
  month,
  months,
  onChange,
}: {
  month: string;
  months: string[];
  onChange: (month: string) => void;
}) {
  return (
    <div className="exp-card exp-month">
      <label>
        Month
        <select value={month} onChange={(e) => onChange(e.target.value)}>
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
            </option>
          ))}
          <option value="all">All months</option>
        </select>
      </label>
      <p className="exp-muted">
        Sets the month for the budget, spending and transactions. A month fills in once its
        statements arrive, usually early the next month.
      </p>
    </div>
  );
}
