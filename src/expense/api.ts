import { auth } from '../lib/firebase';
import type { CategoryId } from './categories';
import type { ExpenseState, SourceUpdate } from './types';

/** The API exists only while `npm run dev` runs on this computer. */
export class ApiUnavailable extends Error {}

async function call(path: string, init: RequestInit = {}): Promise<ExpenseState> {
  const token = await auth.currentUser?.getIdToken();
  let res: Response;
  try {
    res = await fetch(`/api/expense${path}`, {
      ...init,
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    throw new ApiUnavailable('The local server is not running.');
  }
  const type = res.headers.get('content-type') ?? '';
  // The built site answers unknown paths with the app's HTML page.
  if (!type.includes('application/json')) throw new ApiUnavailable('No local server here.');
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body as ExpenseState;
}

export const expenseApi = {
  state: () => call('/state'),
  scan: (from: string, to: string) =>
    call('/scan', { method: 'POST', body: JSON.stringify({ from, to }) }),
  updateSource: (address: string, update: SourceUpdate) =>
    call(`/sources/${encodeURIComponent(address)}`, {
      method: 'PUT',
      body: JSON.stringify(update),
    }),
  reprocess: () => call('/reprocess', { method: 'POST' }),
  setCategory: (target: { key: string } | { merchant: string }, category: CategoryId | null) =>
    call('/category', { method: 'PUT', body: JSON.stringify({ ...target, category }) }),
  setSelfNames: (names: string[]) =>
    call('/self-names', { method: 'PUT', body: JSON.stringify({ names }) }),
};
