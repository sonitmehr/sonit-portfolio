# Sonit Portfolio

An RPG character sheet portfolio at `/`, with a résumé download (`profile.resumeUrl`). The same app also serves the public topic pages (`/travel`, `/gaming`, `/career`, `/credit-cards`) and the private tracker at `/admin`.

## Setup

```bash
npm install
npm --prefix functions install
cp .env.example .env.local   # fill in the Firebase web app values
npm run dev
```

| Command | Purpose |
|---|---|
| `npm run dev` | Local dev server |
| `npm run build` / `npm run preview` | Production build, and serve it locally |
| `npm run typecheck` | TypeScript check |
| `npm run lint:rpg` | Lint the TypeScript code |
| `npm run format` | Prettier on the TypeScript code |
| `npm run seed` | Upload `src/data/seed.json` to Firestore |

## Content

1. Edit `src/data/seed.json` and replace every `TODO(owner)`. `years` and stat values are numbers, so they carry no marker: check them too.
2. To manage content in Firestore, save a service account key as `serviceAccount.json` (gitignored) and run `npm run seed`. It refuses to upload while `TODO(owner)` values remain, unless you pass `--allow-todo`. For a named database, pass `--database NAME`.
3. The page renders `seed.json` first, then replaces it with Firestore content if `portfolio/profile` exists.

The seed script adds and updates documents. It does not delete removed ones.

Icons are simple-icons slugs listed in `src/components/icons.tsx`, or paths such as `/icons/x.svg`. The name and description in `index.html`, and `public/og-image.jpg`, are static and need updating by hand.

`public/Sonit_Mehrotra_Cover_Letter.pdf` is printed from `docs/cover-letter.html`. After editing it, open it in a browser and save it as a PDF over that file. Keep headers and footers off.

These components are kept but not shown on the page: `RecruiterMode.tsx` (a printable résumé view), `StatsPanel.tsx` (with `PassiveAbilities.tsx`) and `FastTravel.tsx` (links to the topic pages).

## Blog and bucket list

`/blog` has two tabs. **Posts** lists published `blogPosts`; each opens at `/blog/<id>` with its photos. **Bucket List** shows the `bucketList` goals marked public. The old `/bucket-list` address redirects to that tab. The timeline beside them places done goals at their completion month, open goals at their target date, and posts not tied to a goal at their own date. Gear is left out, and goals without a date are counted under "Someday".

- Write posts at `/admin/blog`. Photos are resized in the browser to 2000px and stored under `blog/` in Firebase Storage. Drafts stay private until published.
- Manage goals at `/admin/bucket-list`: 🌐/🔒 sets visibility, ☆/⭐ adds a goal to Highlights, "Currently in progress" marks it in progress, and the target date places it on the timeline.

The list was imported once from Trello. To repeat that:

1. `npx tsx scripts/trello-export.ts --file board.json` (a board's "Export as JSON"), or `--board <id>` with `TRELLO_KEY` and `TRELLO_TOKEN` in `.env.local`. Output goes to `.data/` (gitignored).
2. Write the organised list to `.data/bucket-import.json` (`{ categories, items }`, items shaped like `BucketItem` in `src/types.ts`).
3. `npx tsx scripts/bucket-import.ts --dry-run`, then run it without `--dry-run`. It uses your Firebase CLI login, never overwrites existing items, and `--apply-suggestions` makes items with `suggestedPublic` public.

## Contact form

Messages go to the Firestore `messages` collection. The `onMessageCreated` function emails them through Gmail, using an app password. It needs the Blaze plan.

## App Check and Analytics

Both are off until configured. Set `VITE_FIREBASE_MEASUREMENT_ID` for Analytics and `VITE_RECAPTCHA_SITE_KEY` for App Check. Confirm that requests show as verified in the Firebase console before enforcing App Check on Firestore, because enforcement also applies to the admin and topic pages.

## Deploy

```bash
npm install -g firebase-tools
firebase login
firebase use --add                     # select the project
firebase functions:secrets:set SMTP_USER
firebase functions:secrets:set SMTP_PASS
npm run build
firebase deploy                        # hosting + rules + functions
# or only the site:
firebase deploy --only hosting
```

Deploy the rules and indexes before, or together with, the site. Until then the contact form is denied and content comes from `seed.json`:

```bash
firebase deploy --only firestore,storage
```

Local emulators: `firebase emulators:start` (Firestore, Functions, Hosting; needs Java).
