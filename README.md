# Utang Tracker

A mobile-first, offline-capable utang tracker for **SPayLater, Sloan, personal utang, credit cards, and other bills** — plus a list of **may utang sa akin** (people who owe you). See what is due, log payments, and find out when each debt — and all of your utang — will be paid off.

It is a standalone installable PWA in this folder. All data stays on your device in `localStorage`; there is no account, backend, or tracking.

**Live app:** https://benchcodes.github.io/utang-tracker/ — open it on your phone and add it to your home screen.

## Features

- **Home dashboard** — total remaining balance, percent paid, average monthly due, daily and weekly earning targets to cover it, projected debt-free month, overdue alert, a **Sa Akin snapshot** with the total still collectible, and a **Due this week** strip (today through the next 7 days) above the Up next list. Each week card has a Pay button for quick recording.
- **Utang list** — status chips (overdue, due today, due soon, upcoming, paid), progress, remaining balance, payment schedule and installment amount, per-debt payoff month and payments left. Category filters show each type's total outstanding balance as well as its count. Filter by type or paid status; the filter row stays pinned under the top bar while scrolling.
- **Sa Akin list** — a separate list of people who owe you, with initials avatars, remaining balance out of the total, collected progress, optional due date, optional monthly payment, notes, and status chips (overdue, due today/soon, walang due, bayad na). Filter by **May balanse**, **Bayad na**, or **Lahat** (with count badges and a sticky filter row), with a summary of total remaining, total collected, people with a balance, expected monthly collections, and overdue amounts. Receivables stay separate from the utang payoff plan.
- **Add / edit utang** — five types, monthly, every-two-weeks, weekly, or one-time schedules, per-installment amount, due date, and notes. Forms validate as you go and guard unsaved changes.
- **Add / edit may utang sa akin** — name, total amount, remaining balance (starts synced to the total until you edit it), monthly or one-time payment type, monthly amount for recurring entries, optional due date, and notes. Validation catches missing names, non-positive totals, invalid monthly payments, and remaining balances above the total; unsaved edits are guarded before closing.
- **Record payments** — prefilled installment or full balance, quick amount chips, payment date, optional note, and a live “new balance after this payment” preview. Recurring due dates advance by the number of installments covered; full payment marks the utang paid off.
- **Record payments from may utang sa akin** — prefilled monthly payment when one is set (or the full remaining balance otherwise), **Monthly**, **Half balance**, and **Full balance** quick chips, payment date (today or earlier), optional note, and a live preview of the new balance. Partial payments keep the entry open; a full payment marks it **Bayad na**. Overpayments and future dates are blocked.
- **Payment history** — view all payments per utang or per person, with date and note, delete a payment (its amount goes back to the remaining balance), and undo it from the toast. Deleting an entry and clearing all data can also be undone from the toast.
- **Payment receipts** — after recording a payment on an utang or a Sa Akin entry, a receipt dialog opens automatically with a receipt number, payment date, amount, new balance, total paid or received, a **Bayad na** / **Partial** stamp, and the note. Any earlier payment’s receipt can be reopened from its receipt button in payment history. Use **Print / PDF** to print just the slip on one page, or **Copy** to copy the receipt text. The Undo toast waits until the receipt closes so it never covers it, and payments saved before receipts existed still reopen with a generated receipt number and their balance after that payment.
- **Plan tab** — debt-free month and countdown, payoff order (soonest finish first) with progress bars, a monthly calendar with daily payment details and monthly cash-flow totals, plus a month-by-month breakdown. Overdue utang is flagged and planned as a catch-up payment today.
- **What-if simulator** — on the Plan tab, try an extra payment every month and/or a one-time lump sum using the text inputs or native sliders. The Plan hero, payoff order (with `−N mo` / `−N d` badges), and monthly forecast update live to show the new debt-free date, savings, and extra payments applied. Inputs stay ephemeral (not saved to `localStorage` or backups), can be reset with one tap, and amounts are masked when **Hide amounts** is on.
- **Payoff projections** — every active utang gets a payoff date and the latest one becomes your overall debt-free date. The add/edit form previews the estimated payments left and exact final installment date based on the first/next due date, and flags installments that would take over 100 years so tiny or mistyped amounts are caught before saving.
- **Dark mode** — follows your device by default, or force **System / Light / Dark** in Settings. Your choice is applied before first paint (no theme flash), stays in sync across open tabs, and updates the browser `theme-color` to match.
- **Privacy** — hide amounts on Home, Utang, and Sa Akin with the eye button or the Settings switch. What-if inputs and simulated totals are masked too. Free-text notes are not masked, so avoid writing amounts there if you share your screen.
- **Backup & restore** — export a JSON backup of your utang, may utang sa akin, and payment history, then import it on the same or another device. Invalid files show a clear inline error.
- **Calendar reminders** — download a `.ics` with the next 12 due dates per active recurring utang (one for one-time utang), each with a 1-day reminder. Open it with your phone's calendar app.
- **Installable & offline** — web app manifest, home-screen icons, an animated branded launch screen, and a service worker that precaches the production build after the first online load.
- **Update button & What’s New** — when a new build has been downloaded and is waiting, a “May bagong version. Refresh para ma-update.” bar appears at the top with a **Refresh** button. **Settings → What’s new** lists the latest release notes, keeps older updates in a collapsible section, and includes its own **Refresh** button to activate a waiting update or reload to check. First installs never show the update bar.
- **Sample data** — load four sample utang and four sample people who owe you to explore the app, then replace or clear both lists anytime.

## How to use

1. Open **https://benchcodes.github.io/utang-tracker/** (or run it locally and open the Vite URL). There is no account, sign-in, or backend.
2. Use the bottom tabs: **Home**, **Utang**, **Sa Akin**, and **Plan**.
3. Add your utang (amount, schedule, installment, due date) and any people who owe you. You can load sample data first from **Settings** to explore the app.
4. Record payments from a card, the week strip, or an entry's detail view. A receipt opens after each payment, and payment history lets you reopen receipts, delete a payment, or undo it from the toast.
5. Check the **Plan** tab for your debt-free date, payoff order, monthly calendar, and the what-if extra payment simulator. **Settings** has dark mode, hide amounts, backup export/import, calendar reminders (`.ics` download), sample data, and release notes.
6. Your data lives only in this browser under the `utang-tracker:v1` `localStorage` key. Clearing site data deletes it, so export a backup from **Settings -> Backup & restore** before clearing storage or moving to another device.

## Run locally

Requires Node.js 20.19+ (or 22.12+) and npm.

```bash
cd utang-tracker
npm install
npm run dev
```

Open the URL printed by Vite (usually `http://localhost:5173`).

### Production build

```bash
npm run build     # outputs the static site to dist/, including sw.js
npm run preview   # serves dist/ locally, usually at http://localhost:4173
```

The production build uses relative paths, so `dist/` can be hosted at a domain root or a subpath on any static host.

### Quality checks

```bash
npm run lint      # ESLint
npm test          # unit tests for dates, payments, projections, backups, receivables, receipts, calendar export, theme preference, what-if simulation, amount input parsing, and release notes
npm run icons     # regenerate PWA icons from scripts/generate-icons.mjs
```

## Install on your phone

Open **https://benchcodes.github.io/utang-tracker/** on your phone, then add it to your home screen. The app is a normal website until you add it to your home screen. Installation needs **HTTPS** (or `localhost`); the service worker is production-only, so use the live site or `npm run preview`, not `npm run dev`.

- **Android (Chrome / Edge / Samsung Internet):** open the site, then menu **⋮ → Add to Home screen** or **Install app**.
- **iPhone / iPad (Safari):** open the site, tap **Share → Add to Home Screen**.
- **Desktop (Chrome / Edge):** use the install icon in the address bar, or the browser menu → **Install Utang Tracker**.

There is no in-app install banner or custom install prompt; the browser's own install option and the instructions in **Settings → Use it like an app** are intentional.

To try local changes on a physical phone, deploy `dist/` to any static HTTPS host. A plain `http://192.168.x.x` preview URL is not a secure context on most phones, so installing and offline caching will not work there.

### Automatic deployment

Pushes to `main` deploy the app to GitHub Pages through `.github/workflows/deploy.yml`. The workflow installs dependencies, runs lint and unit tests, builds `dist/`, and publishes it to https://benchcodes.github.io/utang-tracker/. You can also run it manually from the repository's **Actions** tab (`workflow_dispatch`).

## Offline behavior

After the first successful production load, the service worker (`dist/sw.js`, generated at build time by `vite.config.js`) precaches the HTML, CSS, JavaScript, fonts, manifest, and icons. It is network-first for page navigations and cache-first for static assets, so:

- Reloading or opening the installed app without a connection still shows your utang, may utang sa akin, and payment history, and lets you add entries or record payments.
- Changes are saved to local storage immediately and survive the offline session.
- A new build gets a new cache name; the old cache is removed when the updated service worker activates.
- The first visit still needs a connection so the app shell can be downloaded.

## App updates

The generated service worker never activates a new version behind your back:

- On load and whenever the installed app returns to the foreground, the app checks `sw.js` for a new build. When one finishes downloading, it waits (`installed`) while the current version keeps working.
- The app shows the inline update bar with **Refresh**. Tapping **Refresh** tells the waiting worker to activate (`SKIP_WAITING`), reloads once the new worker takes control, and leaves the old cache cleaned up.
- Dismissing the bar hides it for that session. The next new version shows it again, and a waiting update is announced again on the next app visit.
- **Settings → What’s new** also has a **Refresh** button (useful if you dismissed the top bar or want to check again) and shows the release notes for the version you are on.
- Because the page itself is network-first, opening the app online (or pressing Refresh) picks up the new HTML, JS, CSS, and fonts. Updates still work offline once downloaded; a first-ever download needs a connection.
- The update bar is an inline `role="status"` banner inside the sticky top bar, not a toast or modal, so it stays visible without blocking payments or dialogs.

### Release checklist

For every update:

1. Add a new entry at the top of `RELEASES` in `src/lib/releases.js` (version, date, short title, user-facing highlights) and keep `LATEST_RELEASE` pointing at the newest entry.
2. Bump `version` in `package.json` (and the root entries in `package-lock.json`) to match.
3. Update this README if behavior changed, then run `npm run lint`, `npm test`, and `npm run build`.
4. Commit and push `main`; the GitHub Actions workflow deploys it. The installed app downloads the new build, shows the **Refresh** bar, and lists the new notes under **Settings → What’s new**.

## Data, privacy, and backups

- All data lives in this browser under the `utang-tracker:v1` local storage key on this device.
- The light/dark preference is stored separately under `color-scheme` (`"light"` or `"dark"`; removed for System) and is not part of the JSON backup, so backups stay portable across devices.
- Clearing site data / browser storage deletes your utang. **Export a backup first.**
- **Settings → Backup & restore** exports `utang-tracker-backup-YYYY-MM-DD.json` with this shape:

  ```json
  {
    "app": "utang-tracker",
    "version": 2,
    "exportedAt": "2026-12-21T00:00:00.000Z",
    "debts": [],
    "receivables": [],
    "settings": { "hideAmounts": false }
  }
  ```

- `receivables` holds the Sa Akin list, including each person's optional monthly payment and payment history.
- New payments also store `receiptNo` (for example `UT-20261225-MQXB` for utang or `SA-20261225-V9CA` for Sa Akin) and `balanceAfter`. These fields are optional: older backups and sample data without them still import and load, and their receipts generate a stable receipt number and derive the balance after that payment from the surrounding payment history.
- Import accepts a current v2 backup, an older v1 backup (its utang load and Sa Akin starts empty), a plain JSON array of debt objects, or an object with only a `receivables` array. Entries with missing names, invalid amounts, or invalid due dates are skipped; if nothing valid remains, the app shows an error and keeps your current data. Import replaces both lists with the contents of the file.
- Hiding amounts only masks the UI; it is not encryption, and notes are not masked. Anyone with access to the browser profile or an exported backup can read the values.
- Calendar export only creates an `.ics` file for you to import. The app itself does not send push notifications or run in the background.

## How due dates and projections work

- Dates are stored as plain `YYYY-MM-DD` calendar dates and formatted locally, avoiding timezone shifts.
- **Due states:** overdue (before today), today, soon (within 7 days), upcoming, or paid.
- **Recurring installments:** each installment amount is paid monthly, every 2 weeks, or weekly. Recording a payment equal to at least one installment advances the next due date by the installments covered; for example, ₱3,000 on a ₱1,500 installment advances two schedule periods. A final payment that clears the balance marks the utang paid. Payments smaller than one installment reduce the balance without moving the due date.
- **Month-end anchors:** monthly due dates keep the day they were created with (e.g. the 31st), clamped to the last day of shorter months, then restored when a month has that day again.
- **Monthly due estimate:** recurring schedules only, not one-time balances. Weekly and every-two-weeks installments are converted to average monthly amounts (52 or 26 payments per year); each debt's installment is capped at its remaining balance.
- **Earning targets:** the Home dashboard divides the average monthly due across 30 days and multiplies that daily amount by 7 for a weekly target. These are set-aside estimates, not income or expense guarantees.
- **Amount inputs:** accept plain numbers, comma or dot thousands separators (`1,500`, `1.500`, `1.500.000`), and `k` shorthand (`1.5k` = ₱1,500). A recurring installment that would take more than 100 years to finish is flagged and blocked until corrected.
- **Payoff date:** calculated by spreading the remaining balance across the installment amount and schedule, starting from the next due date. If the utang is overdue, the plan assumes you catch up **today** and then pay on the schedule. One-time utang finishes on its due date (or today if overdue).
- **Sa Akin due states:** an entry can have no due date (**Walang due**), or a plain `YYYY-MM-DD` due date that shows overdue, today, or soon. Payment dates default to today and cannot be in the future; recording a payment reduces the remaining balance, and deleting a payment or undoing it adds the amount back.
- **Sa Akin monthly payment:** optional and separate from the due date. When set, **Record payment** starts with that amount, the quick chips include **Monthly**, the card and detail view show it, and the detail view estimates how many monthly payments remain. Recording a payment does not advance the due date automatically; update the due date when you agree on a new one. The Sa Akin summary adds up expected monthly collections from active entries with a monthly payment (capped at each remaining balance).
- **Receivables are separate from utang:** the Home dashboard, debt-free date, and Plan tab forecast only count utang; Sa Akin has its own summary and filters.
- **Payment receipts:** a new payment gets a stable receipt number in the form `UT-YYYYMMDD-XXXX` (utang) or `SA-YYYYMMDD-XXXX` (Sa Akin), using the payment date and a short code derived from the payment id. Payments saved without these fields derive the same deterministic number and reconstruct the balance after that payment by adding back newer payments to the current remaining balance. Receipts are personal records, not official receipts.
- **Overall debt-free date:** the latest payoff date among active utang.
- **Monthly forecast:** each simulated installment is placed in the calendar month of its planned payment date; overdue catch-up payments land in the current month.
- **What-if simulator assumptions:** a one-time lump sum is applied **today** to the utang that would finish soonest, spilling any leftover to the next priority. Extra monthly amounts are added each month **after** scheduled installments and go to the utang that would finish soonest at that point. Overdue balances still catch up today, regular installments keep their due dates, freed-up minimums are not rolled over, and no interest or fees are added. With zero inputs the result matches the baseline plan and forecast exactly.
- These are planning estimates, not lender statements. They do not calculate interest, penalties, or fees automatically — update the remaining balance or installment if your lender's schedule changes.

## Project structure

```text
utang-tracker/
├─ .github/workflows/deploy.yml  # lint, test, build, deploy to GitHub Pages
├─ public/
│  ├─ favicon.svg
│  ├─ manifest.webmanifest
│  └─ icons/                    # 192, 512, maskable, apple-touch icons
├─ scripts/generate-icons.mjs   # regenerates icons with sharp
├─ src/
│  ├─ main.jsx                  # React entry + production service-worker registration
│  ├─ App.jsx                   # app state, persistence, theme, update notice, modals, toasts, downloads
│  ├─ styles.css                # light/dark design tokens, responsive layout, components
│  ├─ components/               # modals (debts, receivables, payment, detail, settings), navigation, toast, small UI pieces
│  ├─ pages/                    # HomePage, DebtsPage, ReceivablesPage, PlanPage
│  └─ lib/                      # pure logic: dates, debts, receivables, what-if simulation, releases, storage, formatting, sample data, calendar, theme, service worker updates
├─ index.html
└─ vite.config.js               # Vite build + build-time service worker generation
```

## Design and accessibility notes

- Warm cream/forest/lime palette in light mode and a deep forest/lime palette in dark mode, with Fraunces display type and Manrope UI type bundled locally through `@fontsource-variable` so they work offline.
- Theme colors are CSS `light-dark()` tokens driven by `color-scheme`; an inline script maps the saved override onto `<meta name="color-scheme">` before first paint. Dark-mode text contrast meets WCAG AA (at least 4.5:1, with most text above 6:1), and dark borders, switches, and focus rings meet the 3:1 non-text contrast target.
- Native `<dialog>` modals: bottom sheets on phones, centered cards from 560px up, with focus handling, Escape support, and dirty-form “Keep editing / Discard” prompts. Receivable forms and payment dialogs reuse the same patterns, including inline errors and focus on the first invalid field.
- Four-tab bottom navigation (**Home, Utang, Sa Akin, Plan**), initials avatars for people who owe you, and a consistent status-chip system across both lists.
- Touch-friendly controls, visible focus styles, skip link, reduced-motion support, and layouts checked from 320px phones up to desktop. Cards, filter chips, sliders, timeline progress bars, and bottom-sheet dialogs use natural press/focus feedback, tabular numerals for amounts, and compositor-friendly motion that is disabled under `prefers-reduced-motion`.
- Toast confirmations stay visible until dismissed and offer **Undo** for destructive actions; update notices use an inline status bar instead so dialogs never stack over them. Receipt dialogs hold the Undo toast until they close, and the receipt paper keeps a fixed light palette inside the theme-aware sheet so it stays readable in dark mode. **Print / PDF** prints only the slip on a single page; normal printing with no receipt open still prints the app. **Copy** uses the Async Clipboard API with a legacy fallback and announces the result in a polite live region.
- Built following the repository's Modern Web Guidance notes for dialogs, forms, touch targets, persistent notifications, installable web apps, and dark mode.
