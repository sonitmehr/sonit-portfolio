import { SelectField } from '../Admin/fields';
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
    <div className="exp-month">
      <SelectField
        label="Month"
        value={month}
        onChange={onChange}
        options={[...months.map((m) => [m, monthLabel(m)] as const), ['all', 'All months']]}
      />
      <p className="md-note">
        For the budget, spending and transactions. A month fills in once its statements arrive,
        usually early the next month.
      </p>
    </div>
  );
}
