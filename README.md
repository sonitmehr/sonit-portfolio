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

## Resume

To change the resume, paste its LaTeX code at `/admin/resume` and press Publish. The new PDF is on the site right away. The code itself is kept in `resume/latex`, which only the admin can read. With `npm run dev` only Preview works, because uploads would go to the live site.

- **Address.** Every download button links to `/Sonit_Mehrotra_Resume.pdf`. On the live site `firebase.json` redirects that to the file of the same name in Firebase Storage. The copy in `public/` is only used on your own computer.
- **Compiler.** The cloud function `compileResume` in `functions-resume/` makes the PDF with [Tectonic](https://tectonic-typesetting.github.io). `install-tectonic.js` fetches Tectonic after every `npm install`, so Firebase does too when it builds the function, and the program doesn't have to be in the repository. Tectonic works like XeLaTeX. The two commands of pdfLaTeX that resume templates often use are taken care of in `compile.js`.
- **Setup.** `functions-resume/.env` needs the same `ADMIN_UID` as `functions/.env`.

```bash
npm --prefix functions-resume install    # a few minutes the first time
npm --prefix functions-resume test
firebase deploy --only functions:resume
```

## Blog

`/blog` lists published `blogPosts`, newest first, under a horizontal timeline of the same posts in date order. Each post opens at `/blog/<id>` with its photos. Write posts at `/admin/blog`: photos are resized in the browser to 2000px and stored under `blog/` in Firebase Storage, and drafts stay private until published. The old `/bucket-list` address redirects to `/blog`.

## Bucket list (private)

The bucket list is a private tracker at `/admin/bucket-list` and is not shown on the site.

Each goal can have a cost in rupees. The top of the page adds them up: what is still needed for the goals that are not done, what the done ones cost, and both together. Costs are stored in `bucketCosts` under the goal's id. Only the admin can read them, also when the goal is public.

Its Calendar tab shows planned trips and events. Add one with the button, by tapping a day, or with the calendar button next to a goal. Once it is over, "Create draft post" makes a private blog draft with its name, dates and location, and "Tick off goal" completes the goal it came from. They are stored in `trips`, which only the admin can read, also when the goal is public.

The list was imported once from Trello. To repeat that:

1. `npx tsx scripts/trello-export.ts --file board.json` (a board's "Export as JSON"), or `--board <id>` with `TRELLO_KEY` and `TRELLO_TOKEN` in `.env.local`. Output goes to `.data/` (gitignored).
2. Write the organised list to `.data/bucket-import.json` (`{ categories, items }`, items shaped like `BucketItem` in `src/types.ts`).
3. `npx tsx scripts/bucket-import.ts --dry-run`, then run it without `--dry-run`. It uses your Firebase CLI login, never overwrites existing items, and `--apply-suggestions` makes items with `suggestedPublic` public.

## Admin

The pages under `/admin` follow Material Design 3 without a library. The colours, text sizes and parts (`md-card`, `md-btn`, …) are in `src/pages/Admin/material.css`, and work inside an element with the class `md`. The components that several pages share, such as `FormDialog`, `fields` and `useCollection`, are next to it.

## Routines (private)

`/admin/growth` tracks things done regularly, such as the gym from 6 to 7 am. Every planned time counts as done until it is unticked, so only the plans, the misses and the days at another time are stored. The site and the functions share the rules for this in `functions/shared.mjs`. A click on a routine shows how often it happened since its first day, month by month.

`routineClock` runs every 5 minutes and sends a push notification at the time chosen on the page, if something isn't checked yet. iPhones only allow this for a site on the Home Screen: open `/admin/growth` in Safari, tap Share, then Add to Home Screen, and turn the reminder on in there. The keys come from `npx web-push generate-vapid-keys`: the public one is `PUSH_KEY` in `functions/shared.mjs`, the private one is `VAPID_PRIVATE_KEY` in `functions/.env`. After changing them, the reminder has to be turned on again on every phone.

`npm --prefix functions test` checks all of this against a pretend database and phone.

## Net worth (private)

The Net worth tab of `/admin/growth` adds up investments and belongings, and takes off loans. Every amount is typed in by hand. The code is in `src/pages/Admin/Growth/NetWorth`.

- **Access.** Only the owner's account can open the `netWorth` collection, not the other accounts in `admins`. See `isOwner` in `firestore.rules`.
- **Encryption.** `vault.ts` encrypts every entry in the browser with a key made from a passphrase, so the database never holds anything readable. The passphrase is not stored anywhere. Nobody can reset it, and without it the entries are lost.

## Stocks (private)

`/admin/stocks` lists stocks from the NSE and BSE with the price range to buy them at. While the market is open, `routineClock` checks the prices every 15 minutes and sends an email when one comes into its range, at most once a day per stock. It never buys anything. The server side is in `functions/stocks`, and the rules it shares with the page are in `functions/stocks/rules.mjs`.

- **Prices** come from Yahoo Finance, which is free and needs no account, but isn't an official service. `functions/stocks/yahoo.js` is the only file that knows about it. If prices stay away for about an hour, an email says so.
- **Email** goes from your Gmail address to itself, with an app password entered on the page. It is saved in `secrets/mail`, which no browser can read.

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
