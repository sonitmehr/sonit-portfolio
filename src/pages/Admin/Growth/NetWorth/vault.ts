/**
 * Encrypts in the browser, so the database only holds what nobody can read without the
 * passphrase. The passphrase itself is never stored or sent. The key that is made from it stays
 * on the device until it gets locked.
 */
import { Bytes } from 'firebase/firestore';

/** Something encrypted. */
export interface Sealed {
  /** Random, and new every time. */
  iv: Bytes;
  data: Bytes;
}

/** What it takes, besides the passphrase, to make the key again. */
export interface Vault {
  salt: Bytes;
  rounds: number;
  /** Only the right key opens this, which is how a wrong passphrase is noticed. */
  check: Sealed;
}

/** Slows down guessing. OWASP recommends this many for SHA-256. */
const ROUNDS = 600_000;

async function makeKey(passphrase: string, salt: Uint8Array, rounds: number) {
  // Keyboards can write the same letter in different ways, such as é.
  const text = new TextEncoder().encode(passphrase.normalize('NFKC'));
  const material = await crypto.subtle.importKey('raw', text, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds },
    material,
    { name: 'AES-GCM', length: 256 },
    false, // The browser never hands the key out, not even to this page.
    ['encrypt', 'decrypt'],
  );
}

export async function seal(key: CryptoKey, value: unknown): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const text = new TextEncoder().encode(JSON.stringify(value));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, text);
  return { iv: Bytes.fromUint8Array(iv), data: Bytes.fromUint8Array(new Uint8Array(data)) };
}

/** Fails with any other key than the one it was sealed with. */
export async function unseal<Value>(key: CryptoKey, { iv, data }: Sealed): Promise<Value> {
  const text = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.toUint8Array() },
    key,
    data.toUint8Array(),
  );
  return JSON.parse(new TextDecoder().decode(text));
}

export async function createVault(passphrase: string): Promise<{ vault: Vault; key: CryptoKey }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await makeKey(passphrase, salt, ROUNDS);
  const check = await seal(key, 'open');
  return { vault: { salt: Bytes.fromUint8Array(salt), rounds: ROUNDS, check }, key };
}

export async function openVault({ salt, rounds, check }: Vault, passphrase: string) {
  const key = await makeKey(passphrase, salt.toUint8Array(), rounds);
  await unseal(key, check).catch(() => {
    throw new Error('That isn’t the right passphrase.');
  });
  return key;
}

/** For a browser that refuses to store keys. This one lasts until the page is closed. */
const inMemory = new Map<string, CryptoKey>();

async function onDevice<Result>(use: (keys: IDBObjectStore) => IDBRequest<Result>) {
  const opening = indexedDB.open('net-worth');
  opening.onupgradeneeded = () => opening.result.createObjectStore('keys');
  await new Promise((resolve, reject) => {
    opening.onsuccess = resolve;
    opening.onerror = reject;
  });
  const transaction = opening.result.transaction('keys', 'readwrite');
  const request = use(transaction.objectStore('keys'));
  opening.result.close(); // Takes effect after the transaction.
  await new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onabort = reject;
  });
  return request.result;
}

/** Keys are kept by their salt, so a new passphrase never pushes out a key that is still needed. */
const nameOf = ({ salt }: Vault) => salt.toBase64();

export async function rememberKey(vault: Vault, key: CryptoKey) {
  inMemory.set(nameOf(vault), key);
  await onDevice((keys) => keys.put(key, nameOf(vault))).catch(() => {});
}

export async function loadKey(vault: Vault): Promise<CryptoKey | undefined> {
  return (
    inMemory.get(nameOf(vault)) ??
    (await onDevice((keys) => keys.get(nameOf(vault))).catch(() => undefined))
  );
}

export async function forgetKeys() {
  inMemory.clear();
  await onDevice((keys) => keys.clear());
}
