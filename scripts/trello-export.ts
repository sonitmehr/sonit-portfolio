/**
 * One-time export of Trello boards, so the bucket list can be organised and
 * imported into Firestore. Read-only: nothing is changed on Trello.
 *
 * Put the key and token in .env.local (never committed):
 *   TRELLO_KEY=...
 *   TRELLO_TOKEN=...
 *
 *   npx tsx scripts/trello-export.ts --list              # show your boards and their ids
 *   npx tsx scripts/trello-export.ts --board <id> ...    # export one or more boards
 *   npx tsx scripts/trello-export.ts --file board.json   # use a JSON export from Trello's menu instead
 *
 * Output goes to .data/trello/ (git-ignored):
 *   raw-<board>.json  the full board as Trello returned it
 *   cards.json        one compact entry per card, used to organise the import
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const outDir = new URL('.data/trello/', root);
const args = process.argv.slice(2);
const values = (flag: string) => args.flatMap((arg, i) => (arg === flag ? [args[i + 1]] : []));

function env(name: string) {
  if (process.env[name]) return process.env[name];
  const file = new URL('.env.local', root);
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .find((row) => row.startsWith(`${name}=`));
  return (
    line
      ?.slice(name.length + 1)
      .trim()
      .replace(/^["']|["']$/g, '') || undefined
  );
}

async function trello<T>(path: string): Promise<T> {
  const key = env('TRELLO_KEY');
  const token = env('TRELLO_TOKEN');
  if (!key || !token) {
    console.error('Set TRELLO_KEY and TRELLO_TOKEN in .env.local first.');
    process.exit(1);
  }
  // The header keeps the token out of URLs and logs.
  const res = await fetch(`https://api.trello.com/1/${path}`, {
    headers: {
      Accept: 'application/json',
      Authorization: `OAuth oauth_consumer_key="${key}", oauth_token="${token}"`,
    },
  });
  if (!res.ok) {
    console.error(`Trello said ${res.status} ${res.statusText} for /${path.split('?')[0]}`);
    console.error((await res.text()).slice(0, 300));
    process.exit(1);
  }
  return res.json() as Promise<T>;
}

interface Board {
  id: string;
  name: string;
  url: string;
  closed: boolean;
  lists: { id: string; name: string; closed: boolean; pos: number }[];
  labels: { id: string; name: string; color: string | null }[];
  checklists: {
    id: string;
    idCard: string;
    name: string;
    checkItems: { name: string; state: 'complete' | 'incomplete'; pos: number }[];
  }[];
  cards: {
    id: string;
    name: string;
    desc: string;
    closed: boolean;
    idList: string;
    idLabels: string[];
    due: string | null;
    dueComplete: boolean;
    start?: string | null;
    pos: number;
    shortUrl?: string;
    url?: string;
    dateLastActivity: string;
    cover?: { idAttachment?: string | null };
    attachments?: { id: string; name: string; url: string; mimeType?: string }[];
  }[];
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'board';

/** One flat, readable entry per card. */
function compact(board: Board) {
  const lists = new Map(board.lists.map((list) => [list.id, list]));
  const labels = new Map(board.labels.map((label) => [label.id, label]));
  return [...board.cards]
    .sort(
      (a, b) => (lists.get(a.idList)?.pos ?? 0) - (lists.get(b.idList)?.pos ?? 0) || a.pos - b.pos,
    )
    .map((card) => {
      const list = lists.get(card.idList);
      const cover = card.attachments?.find((file) => file.id === card.cover?.idAttachment);
      const images = (card.attachments ?? []).filter(
        (file) => file.mimeType?.startsWith('image/') || /\.(jpe?g|png|webp|gif)$/i.test(file.url),
      );
      return {
        trelloId: card.id,
        board: board.name,
        list: list?.name ?? '(no list)',
        title: card.name.trim(),
        description: card.desc.trim() || undefined,
        labels: card.idLabels.map((id) => labels.get(id)?.name || labels.get(id)?.color || id),
        due: card.due ?? undefined,
        done: card.dueComplete || undefined,
        archived: card.closed || list?.closed || undefined,
        checklists: board.checklists
          .filter((checklist) => checklist.idCard === card.id)
          .map((checklist) => ({
            name: checklist.name,
            items: [...checklist.checkItems]
              .sort((a, b) => a.pos - b.pos)
              .map((item) => `${item.state === 'complete' ? '[x]' : '[ ]'} ${item.name}`),
          })),
        image: (cover ?? images[0])?.url,
        links: (card.attachments ?? [])
          .filter((file) => !images.includes(file))
          .map((file) => file.url),
        lastActivity: card.dateLastActivity,
        url: card.shortUrl ?? card.url,
      };
    });
}

async function fetchBoard(id: string) {
  return trello<Board>(
    `boards/${encodeURIComponent(id)}?fields=name,url,closed` +
      '&lists=all&list_fields=name,closed,pos' +
      '&labels=all&label_fields=name,color' +
      '&checklists=all&checklist_fields=name,idCard&checkItem_fields=name,state,pos' +
      '&cards=all&card_fields=name,desc,closed,idList,idLabels,due,dueComplete,start,pos,shortUrl,dateLastActivity,cover' +
      '&card_attachments=true&card_attachment_fields=name,url,mimeType',
  );
}

if (args.includes('--list')) {
  const boards = await trello<{ id: string; name: string; closed: boolean; url: string }[]>(
    'members/me/boards?fields=name,closed,url&filter=all',
  );
  for (const board of boards) {
    console.log(`${board.id}  ${board.name}${board.closed ? '  (closed)' : ''}`);
  }
  process.exit(0);
}

const boards: Board[] = [];
for (const file of values('--file')) boards.push(JSON.parse(readFileSync(file, 'utf8')));
for (const id of values('--board')) boards.push(await fetchBoard(id));
if (!boards.length) {
  console.error('Nothing to export. Use --list, --board <id> or --file <export.json>.');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const cards = [];
for (const board of boards) {
  writeFileSync(new URL(`raw-${slug(board.name)}.json`, outDir), JSON.stringify(board, null, 2));
  const rows = compact(board);
  cards.push(...rows);
  const open = rows.filter((row) => !row.archived).length;
  console.log(`${board.name}: ${rows.length} cards (${open} open) in ${board.lists.length} lists`);
}
writeFileSync(new URL('cards.json', outDir), JSON.stringify(cards, null, 2));
console.log(`Wrote ${cards.length} cards to .data/trello/cards.json`);
