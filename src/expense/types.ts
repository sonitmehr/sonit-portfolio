import type { CategoryId } from './categories';

// Shapes shared by the local expense server (server/expense) and the
// /expense-tracker admin page. The server only runs inside `npm run dev`;
// the live page shows an OnlineCopy instead (see online.ts).

export type SourceKind = 'bank' | 'credit_card';

/** A sender that emails statement PDFs, e.g. one bank's credit card statements. */
export interface SourceInfo {
  /** Sender email address, lower case. Also the source's id. */
  address: string;
  name: string;
  kind: SourceKind;
  /** Statements from disabled senders are not downloaded or parsed. */
  enabled: boolean;
  /** Read only the newest statement from this sender. Older ones are skipped, unless read before. */
  latestOnly: boolean;
  /** The password itself never leaves the server. */
  hasPassword: boolean;
  /** Statement PDFs seen from this sender in scans. */
  statementCount: number;
  lastSubject: string;
  /** Subject or file name says "statement". Used to pick sensible defaults. */
  looksLikeStatement: boolean;
  /** Parser that read the latest statement, e.g. "generic". */
  parser: string | null;
}

export type StatementStatus =
  | 'not_downloaded'
  | 'skipped'
  | 'needs_password'
  | 'wrong_password'
  | 'parsed'
  | 'no_transactions'
  | 'unsupported'
  | 'error';

/** The parsed transactions compared with the totals printed on the statement. */
export interface StatementCheck {
  ok: boolean;
  message: string;
}

export interface StatementInfo {
  id: string;
  source: string;
  subject: string;
  /** ISO date-time the email arrived. */
  receivedAt: string;
  filename: string;
  status: StatementStatus;
  error: string | null;
  transactionCount: number;
  parser: string | null;
  /** Totals of the parsed transactions. */
  moneyOut: number;
  moneyIn: number;
  check: StatementCheck | null;
}

export type Direction = 'debit' | 'credit';

export interface Transaction {
  id: string;
  statementId: string;
  source: string;
  /** YYYY-MM-DD */
  date: string;
  description: string;
  /** Always positive; `direction` says which way the money moved. */
  amount: number;
  direction: Direction;
  balance: number | null;
}

/** A transaction with its spending category, worked out on the server. */
export interface CategorizedTransaction extends Transaction {
  /** Stable id from the transaction's own fields; survives re-reading the statement. */
  key: string;
  /** Payee or merchant, pulled out of the description (e.g. "Swiggy"). */
  merchant: string;
  category: CategoryId;
  /** Why it got this category, e.g. 'Keyword "swiggy"'. */
  categoryBy: string;
}

/** What the online copy keeps of a transaction. Long numbers are masked. */
export type OnlineTransaction = Omit<CategorizedTransaction, 'id' | 'statementId' | 'balance'>;

/** The copy saved to the live database, shown read-only on the live site. */
export interface OnlineCopy {
  /** ISO date-time it was saved. */
  savedAt: string;
  sources: Pick<SourceInfo, 'address' | 'name'>[];
  transactions: OnlineTransaction[];
}

/** Monthly spending limits, saved in the live database next to the online copy. */
export interface Budget {
  /** Rupees per month. A category without a limit is left out. */
  limits: Partial<Record<CategoryId, number>>;
  /** ISO date-time. */
  updatedAt: string;
}

export interface CategorySettings {
  /** Names your banks print for you, to spot transfers between your own accounts. */
  selfNames: string[];
  /** Category for every transaction with this payee (payee upper-cased). */
  merchantRules: Record<string, CategoryId>;
}

export interface ScanInfo {
  at: string;
  from: string;
  to: string;
  messages: number;
  attachments: number;
}

export interface ExpenseState {
  /** GMAIL_USER and GMAIL_APP_PASSWORD are set in .env. */
  configured: boolean;
  account: string | null;
  lastScan: ScanInfo | null;
  sources: SourceInfo[];
  statements: StatementInfo[];
  transactions: CategorizedTransaction[];
  categorySettings: CategorySettings;
}

export interface SourceUpdate {
  name?: string;
  kind?: SourceKind;
  enabled?: boolean;
  latestOnly?: boolean;
  /** A new password. An empty string removes the saved one. */
  password?: string;
}
