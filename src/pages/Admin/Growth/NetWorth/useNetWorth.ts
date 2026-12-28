import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocsFromServer,
  onSnapshot,
  runTransaction,
  setDoc,
  writeBatch,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '../../../../lib/firebase';
import type { Details, Entry } from './entries';
import {
  createVault,
  forgetKeys,
  loadKey,
  openVault,
  rememberKey,
  seal,
  unseal,
  type Sealed,
  type Vault,
} from './vault';

const VAULT = doc(db, 'netWorth', 'vault');
const ENTRIES = collection(db, 'netWorth', 'vault', 'entries');

const LOADING_FAILED = 'Your net worth couldn’t be loaded. Please try again later.';

export const saveEntry = async (key: CryptoKey, id: string | undefined, details: Details) =>
  setDoc(id ? doc(ENTRIES, id) : doc(ENTRIES), await seal(key, details));

export const deleteEntry = (id: string) => deleteDoc(doc(ENTRIES, id));

/** Undefined when it can't be decrypted. */
async function readEntry(key: CryptoKey, snapshot: QueryDocumentSnapshot) {
  try {
    const details = await unseal<Details>(key, snapshot.data() as Sealed);
    return { ...details, id: snapshot.id };
  } catch {
    return undefined;
  }
}

const readEntries = async (key: CryptoKey, docs: QueryDocumentSnapshot[]) =>
  (await Promise.all(docs.map((snapshot) => readEntry(key, snapshot)))).filter(
    (entry) => entry !== undefined,
  );

/** Sets the first passphrase, or a new one, for which every entry is encrypted again. */
async function savePassphrase(passphrase: string, current?: { vault: Vault; key: CryptoKey }) {
  const { vault, key } = await createVault(passphrase);
  // First of all, so this device can open whatever ends up in the database.
  await rememberKey(vault, key);
  let isDone;
  try {
    // Not the ones on the page, which can be behind.
    const entries = current
      ? await readEntries(current.key, (await getDocsFromServer(ENTRIES)).docs)
      : [];
    const sealed = await Promise.all(
      entries.map(async ({ id, ...details }) => ({ id, data: await seal(key, details) })),
    );
    // All or nothing, and never over a passphrase that this device doesn't know about.
    isDone = await runTransaction(db, async (transaction) => {
      const stored = (await transaction.get(VAULT)).data() as Vault | undefined;
      if (stored?.salt.toBase64() !== current?.vault.salt.toBase64()) return false;
      transaction.set(VAULT, vault);
      sealed.forEach(({ id, data }) => transaction.set(doc(ENTRIES, id), data));
      return true;
    });
  } catch {
    throw new Error('That couldn’t be saved. Please check your connection and try again.');
  }
  if (!isDone)
    throw new Error('Another device just set a passphrase. Please open this page again.');
  return vault;
}

/** Deletes everything, for when the passphrase is lost and nobody can read it any more. */
export async function startOver() {
  try {
    const { docs } = await getDocsFromServer(ENTRIES);
    const batch = writeBatch(db);
    docs.forEach(({ ref }) => batch.delete(ref));
    batch.delete(VAULT);
    await batch.commit();
  } catch {
    throw new Error('That didn’t work. Please check your connection and try again.');
  }
}

/** Everything the Net worth tab shows, kept up to date. */
export function useNetWorth() {
  /** Undefined while loading, and null until there is a passphrase. */
  const [vault, setVault] = useState<Vault | null>();
  /** Undefined while loading, and null when this device is locked. */
  const [key, setKey] = useState<CryptoKey | null>();
  const [entries, setEntries] = useState<Entry[]>();
  const [unreadable, setUnreadable] = useState(0);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string>();

  useEffect(
    () =>
      onSnapshot(
        VAULT,
        { includeMetadataChanges: true },
        (snapshot) => {
          const found = snapshot.data() as Vault | undefined;
          // Without a connection, "not found" only means that nobody could be asked.
          if (!found && snapshot.metadata.fromCache) return;
          setVault((now) => (found && now?.salt.isEqual(found.salt) ? now : (found ?? null)));
        },
        () => setProblem(LOADING_FAILED),
      ),
    [],
  );

  useEffect(() => {
    if (!vault) return setKey(undefined);
    let isCurrent = true;
    loadKey(vault).then((found) => isCurrent && setKey(found ?? null));
    return () => {
      isCurrent = false;
    };
  }, [vault]);

  useEffect(() => {
    if (!key) return setEntries(undefined);
    let newest = 0;
    const stop = onSnapshot(
      ENTRIES,
      { includeMetadataChanges: true },
      async ({ docs, metadata }) => {
        const turn = ++newest;
        const found = await readEntries(key, docs);
        // Decrypting takes a moment, in which a newer list can arrive.
        if (turn !== newest) return;
        // As above: an empty list without a connection says nothing.
        setEntries((now) => (docs.length || !metadata.fromCache ? found : now && []));
        setUnreadable(docs.length - found.length);
        setSaving(metadata.hasPendingWrites);
      },
      () => setProblem(LOADING_FAILED),
    );
    return () => {
      newest = -1;
      stop();
    };
  }, [key]);

  /** Shows a message when something can't be saved. */
  const save = useCallback((write: Promise<unknown>) => {
    setProblem(undefined);
    write.catch(() => setProblem('That couldn’t be saved. Please try again.'));
  }, []);

  return {
    vault,
    key,
    entries,
    unreadable,
    saving,
    problem,
    save,
    setPassphrase: async (passphrase: string) =>
      setVault(await savePassphrase(passphrase, vault && key ? { vault, key } : undefined)),
    unlock: async (passphrase: string) => {
      const found = await openVault(vault!, passphrase);
      await rememberKey(vault!, found);
      setKey(found);
    },
    lock: async () => {
      await forgetKeys().catch(() => {});
      // Still there when the browser couldn't delete it.
      if (await loadKey(vault!)) setProblem('This device couldn’t be locked. Please try again.');
      else setKey(null);
    },
  };
}
