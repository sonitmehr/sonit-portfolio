import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import { PUSH_KEY } from '../../../../functions/shared.mjs';

/** iPhones only offer this to a site that was added to the Home Screen. */
export const canNotify = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** A short name for a phone. Its address itself is long, and whoever has it can write to it. */
async function idOf({ endpoint }: PushSubscription) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return Array.from(new Uint8Array(hash, 0, 16), (n) => n.toString(16).padStart(2, '0')).join('');
}

async function findSubscription() {
  const registration = await navigator.serviceWorker.getRegistration();
  return registration?.pushManager.getSubscription();
}

/** The id of this phone if it is signed up. */
export async function findThisPhone() {
  const subscription = canNotify() ? await findSubscription() : undefined;
  return subscription ? idOf(subscription) : undefined;
}

/** Gives up when the phone's notification service doesn't answer. */
const inTime = <Answer>(answer: Promise<Answer>) =>
  Promise.race([
    answer,
    new Promise<never>((_, reject) => {
      const error = new Error('The notification service didn’t answer. Please try again later.');
      setTimeout(() => reject(error), 20_000);
    }),
  ]);

/** Signs this phone up and returns its id. */
export async function signUp() {
  // This comes first, because iPhones only ask right after a tap.
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new Error(
      'Notifications are blocked. Allow them in your phone’s settings for this app. If it isn’t listed there, remove it from the Home Screen and add it again.',
    );
  }
  // Shows the notifications. Visitors never get it, because it is only added here.
  await navigator.serviceWorker.register('/push-sw.js');
  const { pushManager } = await navigator.serviceWorker.ready;
  // One that is left over may no longer work.
  await (await pushManager.getSubscription())?.unsubscribe();
  const subscription = await inTime(
    pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUSH_KEY }),
  );
  const id = await idOf(subscription);
  await setDoc(doc(db, 'pushDevices', id), {
    ...subscription.toJSON(),
    page: `${window.location.origin}/admin/growth`,
    addedAt: serverTimestamp(),
  });
  return id;
}

export async function signOut(id: string) {
  await deleteDoc(doc(db, 'pushDevices', id));
  await (await findSubscription())?.unsubscribe();
}
