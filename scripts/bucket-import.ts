/**
 * One-time import of the organised bucket list (.data/bucket-import.json) into Firestore.
 *
 * Uses the Firebase CLI login (run `npx firebase-tools login` once), so no service
 * account key is needed. Existing bucketList documents are never overwritten.
 *
 *   npx tsx scripts/bucket-import.ts --dry-run              # show what would be written
 *   npx tsx scripts/bucket-import.ts                        # import, everything private
 *   npx tsx scripts/bucket-import.ts --apply-suggestions    # import, suggested items public
 */
import { execSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';

const PROJECT = 'sonitmehrotra-portfolio';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const applySuggestions = args.includes('--apply-suggestions');
const XP_TIERS = [0, 201, 501, 1001, 2001, 3501];

interface Category {
  id: string;
  label: string;
  icon: string;
  color: string;
}
interface Item {
  id: string;
  category: string;
  status: string;
  xpValue: number;
  suggestedPublic?: boolean;
  [key: string]: unknown;
}

const data = JSON.parse(
  readFileSync(new URL('../.data/bucket-import.json', import.meta.url), 'utf8'),
) as { categories: Category[]; items: Item[] };

type Value = Record<string, unknown>;
function encode(value: unknown): Value {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number')
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  return { mapValue: { fields: fields(value as Record<string, unknown>) } };
}
const fields = (object: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(object).map(([key, value]) => [key, encode(value)]));

function accessToken() {
  // Any CLI command refreshes the stored token if it has expired.
  execSync(`npx -y firebase-tools@latest projects:list`, { stdio: 'pipe' });
  const store = JSON.parse(
    readFileSync(join(homedir(), '.config/configstore/firebase-tools.json'), 'utf8'),
  );
  const token = store.tokens?.access_token;
  if (!token) throw new Error('Not logged in. Run: npx firebase-tools login');
  return token as string;
}

const docs = data.items.map(({ suggestedPublic, ...item }) => ({
  ...item,
  isPublic: applySuggestions ? Boolean(suggestedPublic) : false,
}));

// The admin dashboard reads these totals, so they must match the imported items.
const breakdown = Object.fromEntries(
  data.categories.map((cat) => {
    const inCat = docs.filter((item) => item.category === cat.id);
    return [
      cat.id,
      {
        label: cat.label,
        icon: cat.icon,
        color: cat.color,
        total: inCat.length,
        completed: inCat.filter((item) => item.status === 'completed').length,
      },
    ];
  }),
);
const completed = docs.filter((item) => item.status === 'completed');
const totalXp = completed.reduce((sum, item) => sum + item.xpValue, 0);
const currentLevel = XP_TIERS.filter((min) => totalXp >= min).length;

console.log(
  `${docs.length} items, ${docs.filter((d) => d.isPublic).length} public, ` +
    `${completed.length} completed (${totalXp} XP, level ${currentLevel}), ${data.categories.length} categories`,
);
if (dryRun) process.exit(0);

const token = accessToken();
const writes = [
  ...docs.map(({ id, ...item }) => ({
    update: {
      name: `projects/${PROJECT}/databases/(default)/documents/bucketList/${id}`,
      fields: fields(item),
    },
    currentDocument: { exists: false },
  })),
  {
    update: {
      name: `projects/${PROJECT}/databases/(default)/documents/config/categories`,
      fields: fields({ bucketList: data.categories }),
    },
    updateMask: { fieldPaths: ['bucketList'] },
  },
  {
    update: {
      name: `projects/${PROJECT}/databases/(default)/documents/userStats/gamification`,
      fields: fields({
        categoryBreakdown: breakdown,
        totalXp,
        totalCompleted: completed.length,
        currentLevel,
      }),
    },
    updateMask: { fieldPaths: ['categoryBreakdown', 'totalXp', 'totalCompleted', 'currentLevel'] },
  },
];

// A commit is atomic: if any item already exists, nothing is written.
const res = await fetch(`${BASE}:commit`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ writes }),
});
if (!res.ok) {
  const text = await res.text();
  console.error(`Import failed (${res.status}). Nothing was written.`);
  console.error(
    text.includes('ALREADY_EXISTS') ? 'Some items are already in bucketList.' : text.slice(0, 500),
  );
  process.exit(1);
}
console.log(`Imported ${docs.length} items into bucketList.`);
