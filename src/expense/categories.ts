// Spending categories, shared by the expense server and the page.

/**
 * spend: counts as spending. invest: money put into investments.
 * income: money coming in. transfer: money moving between your own
 * accounts or paying a card bill, which is neither spending nor income
 * (the card's own statement already lists what was bought).
 */
export type CategoryKind = 'spend' | 'invest' | 'income' | 'transfer';

export const CATEGORIES = [
  { id: 'food', label: 'Food & dining', kind: 'spend' },
  { id: 'groceries', label: 'Groceries', kind: 'spend' },
  { id: 'transport', label: 'Transport', kind: 'spend' },
  { id: 'fuel', label: 'Fuel', kind: 'spend' },
  { id: 'travel', label: 'Travel', kind: 'spend' },
  { id: 'shopping', label: 'Shopping', kind: 'spend' },
  { id: 'bills', label: 'Bills & recharges', kind: 'spend' },
  { id: 'rent', label: 'Rent & housing', kind: 'spend' },
  { id: 'health', label: 'Health & fitness', kind: 'spend' },
  { id: 'entertainment', label: 'Entertainment & subscriptions', kind: 'spend' },
  { id: 'vehicle', label: 'Vehicle', kind: 'spend' },
  { id: 'fees', label: 'Bank fees & charges', kind: 'spend' },
  { id: 'cash', label: 'Cash withdrawals', kind: 'spend' },
  { id: 'people', label: 'Paid to people', kind: 'spend' },
  { id: 'other', label: 'Other spending', kind: 'spend' },
  { id: 'investments', label: 'Investments', kind: 'invest' },
  { id: 'self_transfer', label: 'Between my accounts', kind: 'transfer' },
  { id: 'card_payment', label: 'Credit card bill payments', kind: 'transfer' },
  { id: 'salary', label: 'Salary', kind: 'income' },
  { id: 'interest', label: 'Interest & dividends', kind: 'income' },
  { id: 'refund', label: 'Refunds & cashback', kind: 'income' },
  { id: 'received', label: 'Received from people', kind: 'income' },
  { id: 'other_income', label: 'Other money in', kind: 'income' },
] as const satisfies readonly { id: string; label: string; kind: CategoryKind }[];

export type CategoryId = (typeof CATEGORIES)[number]['id'];

const BY_ID = new Map<string, (typeof CATEGORIES)[number]>(CATEGORIES.map((c) => [c.id, c]));

export const isCategory = (id: unknown): id is CategoryId =>
  typeof id === 'string' && BY_ID.has(id);
export const categoryLabel = (id: CategoryId) => BY_ID.get(id)?.label ?? id;
export const categoryKind = (id: CategoryId): CategoryKind => BY_ID.get(id)?.kind ?? 'spend';
