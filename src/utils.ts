import type { Campaign } from './types';

export const isTodo = (value?: string) => !value || value.startsWith('TODO(owner)');

/** A link is usable only when it has been filled in and has a safe scheme. */
export const usableUrl = (value?: string) =>
  value && !isTodo(value) && /^(https?:\/\/|\/(?!\/))/.test(value) ? value : undefined;

export function formatDate(value?: string) {
  if (!value) return 'Present';
  const match = /^(\d{4})-(\d{2})/.exec(value);
  if (!match) return value;
  return new Date(Number(match[1]), Number(match[2]) - 1).toLocaleDateString('en', {
    month: 'short',
    year: 'numeric',
  });
}

export function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked. State then lives in memory for this visit.
  }
}

/** Runs once the page has loaded and the main thread is free. */
export function whenIdle(callback: () => void): () => void {
  let timer: number | undefined;
  const schedule = () => {
    timer = window.setTimeout(callback, 1500);
  };
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });
  return () => {
    window.removeEventListener('load', schedule);
    window.clearTimeout(timer);
  };
}

/** Newest first. Entries without a real date keep their given order, at the end. */
export function newestFirst(campaign: Campaign[]) {
  const key = (entry: Campaign) => (/^\d{4}/.test(entry.start) ? entry.start : '');
  return [...campaign].sort((a, b) => key(b).localeCompare(key(a)));
}

/** "Aug 2021" when both ends match, otherwise "Sep 2021 to Aug 2025". */
export const formatRange = (start: string, end?: string) =>
  start === end ? formatDate(start) : `${formatDate(start)} to ${formatDate(end)}`;

/** Issuer and date on one line. The date is left out when it is not known. */
export const issued = (item: { issuer: string; date: string }) =>
  item.date ? `${item.issuer}, ${formatDate(item.date)}` : item.issuer;

/** "1 day", "2 days". */
export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
