/**
 * Upserts src/data/seed.json into Firestore with the Admin SDK.
 *
 *   npx tsx scripts/seed.ts                 # default database
 *   npx tsx scripts/seed.ts --database NAME # named database
 *   npx tsx scripts/seed.ts --allow-todo    # also upload TODO(owner) placeholders
 */
import { readFileSync } from 'node:fs';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const raw = read('../src/data/seed.json');
const todos = raw.match(/TODO\(owner\)/g)?.length ?? 0;
if (todos && !process.argv.includes('--allow-todo')) {
  console.error(
    `seed.json still has ${todos} TODO(owner) values. Fill them in, or pass --allow-todo.`,
  );
  process.exit(1);
}

const flag = process.argv.indexOf('--database');
const databaseId = flag > -1 ? process.argv[flag + 1] : undefined;
const app = initializeApp({ credential: cert(JSON.parse(read('../serviceAccount.json'))) });
const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

const { profile, ...collections } = JSON.parse(raw) as {
  profile: object;
  [name: string]: object | { id: string }[];
};

const batch = db.batch();
batch.set(db.doc('portfolio/profile'), profile);
for (const [name, docs] of Object.entries(collections)) {
  for (const item of docs as { id: string }[]) batch.set(db.doc(`${name}/${item.id}`), item);
}
await batch.commit();
console.log(`Seeded ${databaseId ?? 'the default database'}.`);
