/**
 * Copies the cover of every public game into src/gaming/covers, so /gaming still shows
 * them on networks that block PlayStation and Steam.
 *
 *   npm run gaming:covers
 *
 * Only reads what any visitor can read. Run it after making games public, then deploy.
 * Until then a new game simply loads its cover from the original address.
 */
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { coverFile } from '../src/gaming/coverFile';

const FOLDER = new URL('../src/gaming/covers/', import.meta.url);
const DATABASE =
  'https://firestore.googleapis.com/v1/projects/sonitmehrotra-portfolio/databases/(default)/documents';

const response = await fetch(`${DATABASE}:runQuery`, {
  method: 'POST',
  body: JSON.stringify({
    structuredQuery: {
      select: { fields: [{ fieldPath: 'coverArtUrl' }] },
      from: [{ collectionId: 'gamingProgress' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'isPublic' },
          op: 'EQUAL',
          value: { booleanValue: true },
        },
      },
    },
  }),
});
if (!response.ok) throw new Error(`Could not read the games: HTTP ${response.status}`);
type Row = { document?: { fields?: { coverArtUrl?: { stringValue?: string } } } };
const urls = ((await response.json()) as Row[])
  .map((row) => row.document?.fields?.coverArtUrl?.stringValue ?? '')
  .filter((url) => /^https?:/.test(url));
// An empty answer must not be taken as "delete every copy".
if (!urls.length) throw new Error('No public games with a cover were found.');

mkdirSync(FOLDER, { recursive: true });
const wanted = new Set(urls.map(coverFile));
let added = 0;
await Promise.all(
  [...new Set(urls)].map(async (url) => {
    const file = new URL(coverFile(url), FOLDER);
    if (existsSync(file)) return;
    const cover = await fetch(url);
    if (!cover.ok || !cover.headers.get('content-type')?.startsWith('image/')) {
      console.warn(`Skipped (HTTP ${cover.status}): ${url}`);
      return;
    }
    writeFileSync(file, Buffer.from(await cover.arrayBuffer()));
    added++;
  }),
);
const unused = readdirSync(FOLDER).filter((file) => !wanted.has(file));
for (const file of unused) rmSync(new URL(file, FOLDER));

console.log(`${wanted.size} covers: ${added} added, ${unused.length} no longer used and removed.`);
