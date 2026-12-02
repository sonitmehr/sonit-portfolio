export const loadFirebase = () => import('./firebase');

type EventName =
  'resume_download' | 'cover_letter_download' | 'quest_open' | 'recruit_open' | 'message_sent';

/** Fire and forget. Analytics must never break or delay the page. */
export function track(name: EventName, params?: Record<string, string>) {
  if (!import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) return;
  loadFirebase()
    .then((firebase) => firebase.logAnalytics(name, params))
    .catch(() => {});
}
