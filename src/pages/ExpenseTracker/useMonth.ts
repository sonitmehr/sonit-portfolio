import { useMemo, useState } from 'react';
import { defaultMonth, monthOf, monthsOf } from '../../expense/totals';
import type { OnlineTransaction } from '../../expense/types';

/** The month the page shows ("all" for every month), and its transactions. */
export function useMonth(transactions: OnlineTransaction[]) {
  const [picked, setMonth] = useState<string | null>(null);
  const months = useMemo(() => monthsOf(transactions), [transactions]);
  const known = picked === 'all' || (picked !== null && months.includes(picked));
  const month = known ? picked : (defaultMonth(months) ?? 'all');
  const shown = useMemo(
    () => (month === 'all' ? transactions : transactions.filter((t) => monthOf(t.date) === month)),
    [transactions, month],
  );
  return { month, months, setMonth, shown };
}
