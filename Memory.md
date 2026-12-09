# Sathi: Memory

Not needed before building starts. Once it does, **update this after every task** and keep it short.

## Current state

- **Last updated:** 2026-12-08
- **Current phase:** Sathi is a B2B service and now has its admin settings and its embeddable script. Done 2026-12-07 on `bank-app` (local, not pushed): (1) `SATHI_PUBLIC_URL` (checked at start, shown in each bank's connect steps); (2) admin: per-bank settings (voice on/off, first language, helpline, name; they travel with the pack, so `/api/sathi/pack` now returns `{ pack, settings }`), key status (set or not, never values), add and remove admins, change own password, activity log of the last 100 actions (no codes, keys, tokens, passwords or packs); (3) `dist/sathi.js`, built by `vite build --mode embed`: one classic script with its CSS in a Shadow DOM, mounted by `<script src="https://SATHI/sathi.js" data-token="PAGE_TOKEN" defer>`. The pack has an optional `site` section (pages, figures to read, buttons to light, extra protected boxes); Sathi opens a page (hash or same-site path only), reads text, lights buttons with a drawn box, and never clicks or types (a test checks the source). The old Kiranpath widget (`widget.ts`, `bankVoice.ts`, `account.ts`, `fab.ts`, `actions.ts`) was removed; `session.ts` and the loan-form engine stay, but `sathi.js` does not use them yet. PartnerBrief is now final (routes, script tag, `site` section, CSP lines, Node connector). Checked end to end with a sample bank outside the repo (port 4001) against Sathi on 3005 in the built-in browser with typed questions: pairing, token, pack, opening hash and path pages, reading, lighting, secrets, bad token. Not checked: a real microphone, a phone, Docker (daemon off; the runtime file set was run by hand).
- **Later the same day (2026-12-07), on `bank-app`, local, not pushed, four parts each committed:** (1) `sathi.js` reads a figure rather than opening a page when the words ask for one ("how much", "what is", "owe", "due", "कितना", "बकाया" …); per-bank button corner and lift (0 to 200 px, set through the CSSOM); the admin tab title on a bank page is "<Bank> · Sathi admin". (2) Keyed mode, server side: `server/keyed.ts` and the routes `POST /api/sathi/stt`, `/tts`, `/understand` (page token from the bank's own address, per-address and per-bank limits, 1 MB audio, 8 second limit, nothing logged); per-bank switches "better voice (Sarvam)" and "AI understanding (OpenRouter)" (off by default, effective only with the key set; logged in the activity log); `sathi.js` records and plays server voice and falls back to browser speech and phrase matching with a note. OpenRouter's public list has `minimax/minimax-m4` (checked); the model stays env-driven. (3) Forms: `site.forms` in the pack, `forms.ts` (the conversation) and `fill.ts` (the only code that writes a box); submit is lit, never pressed; cancel restores. (4) Checked end to end with the sample bank on port 4001 against Sathi on 3008 with no keys (typed input): figure over page, button corner and lift, form fill, read-back with lit boxes, yes lighting submit with the bank page's title unchanged, hmm treated as no, cancel restoring, the admin page's Settings tab showing "Key not set"; and a pretend Sathi whose keyed routes fail, to see the page fall back ("Using basic voice", "Using basic understanding"). **Not checked: any live call to Sarvam or OpenRouter (none was made; they cost credits and need the owner's say-so), a real microphone or the recording, the server voice playing, a phone, Docker (daemon off; the runtime file set was run from a temp folder).**
- **2026-12-07, Vercel and Turso (on `bank-app`, local, not pushed; not deployed):** the server now uses one async database adapter (`server/db.ts`): Turso via `@libsql/client/web` (pinned 0.18.0) when `TURSO_DATABASE_URL` is set, else the `node:sqlite` file. `tenants`, `admin`, `activity`, `sathiApi` are async. Admin sessions, sign-in lockouts, wrong pairing codes and the daily keyed-call count moved into the database (tables `sessions`, `login_failures`, `pair_tries`, `daily_use`); first-admin seed, admin add/remove, pairing and bank add are single atomic statements. Per-minute rate limits and the password-hash cap stay per instance. `TRUST_PROXY=1` makes limits use `X-Forwarded-For` (`server/ip.ts`). `api/index.ts` is the Vercel function; `vercel.json` rewrites `/api/*` to it. Local run, `npm test` (562 tests), build and a function smoke run (with the file database) pass. **Not checked: a real Turso database, a real Vercel build or deploy (no CLI used), whether Vercel compiles `.ts` imports with extensions, and whether it keeps the original `/api/...` URL in the function.**
- **File being worked on:** none

## Completed

- Planning documents: CONTEXT, PRD, Architecture, Agents, Phases, Design
- Phase 0 (2026-11-27): git repo (no commit yet), Vite + TypeScript, static server (`server/app.ts`), 8 tests passing, Dockerfile, compose file, README
- Verified: clean `npm ci` and build; server serves the page with no keys

- 2026-11-27: `docker compose up --build` passed with no `.env` (Docker Desktop 4.100.1); page and script return 200 at localhost:3000

- 2026-11-27: Phase 1: six screens drawn from `journey.json` (hi, en, bn), six fake offers, language switch, 35 tests; journey completed in the browser at 360px and 320px

- 2026-11-27: Phase 2: `numbers.ts`, `confirm.ts`, `guard.ts` with tests (hi, en, bn)
- 2026-11-27: Phase 3: Sathi widget, keyless rules brain, highlight, captions, fallback buttons, typed input, mic pause on OTP; 119 tests; checked in Chrome with simulated speech

- 2026-11-27: Phase 4: mode choice, confirm then act, undo, loan form by voice, KFS reading and check question (`session.ts`, `capture.ts`, `actions.ts`); checked in Chrome with simulated speech. English heard by a real microphone on the laptop
- 2026-11-27: short spoken replies kept, wider "yes" matching, clearer instalment question, stale "required" message fixed; 169 tests
- 2026-11-27: DemoLoan now looks like a lender website (`site.ts`): home page, step bar, loan summary, footer, side panel on desktop; checked in the built-in browser at desktop and phone width. Not committed
- 2026-11-27: second design pass: navy hero with example loan, offers table, numbered steps, icons (`icons.ts`), step circles, footer columns. All figures come from the pack. Checked at 1366, 768 and 320px. Not committed
- 2026-11-27: wider yes and no lists in all three languages
- 2026-11-27: form flow changed: ask every question, read all back, one yes, read each while filling; corrections and one undo for all. 181 tests; checked in the built-in browser with typed input. Not committed

- 2026-11-27: full journey run in Hindi and Bengali in the built-in browser with typed text (no microphone). Fixed: Bengali "আঠারোশো"-style amounts, fee reply punctuation. 190 tests
- Known: only "yes, please" is recognised from the user's microphone in English; plain "yes" is not (cause unknown)

- 2026-11-27: one statement can fill several answers (`statement.ts`), then only the missing ones are asked; 199 tests; checked in the browser with typed English

- 2026-11-28: phone-first redesign: lender renamed Vyapar Kiran, one 430px layout, tap chips, bottom-sheet Sathi, drawn shop picture; demo banner removed, notice kept in footer, OTP box and final screen (user asked for a realistic site). Android repeated-result fix. 210 tests; checked in the built-in browser at phone and desktop size
- 2026-11-28: committed (8a6049c); fresh clone built with no cache and served the page with no keys. Not pushed: no GitHub repo yet

- 2026-11-28: Sathi button draggable (`sathi/fab.ts`, pointer events, clamped to the 430px column, re-clamped on resize; tap and keyboard still open it); home page shortened: swipeable offers row, folded sections, smaller picture. 215 tests; checked in the built-in browser at 375px and 320px. Not committed
- 2026-11-28: Sathi is now a small floating card; the page behind is dimmed and blurred (not on the OTP step), only the highlighted item can be pressed, tapping the dim area closes Sathi
- 2026-11-28: Sathi restyled as a dark floating toolbar with a speaking wave; page dulled without blur; taps on it ignored; only the close button ends it
- 2026-11-28: form flow changed again: boxes fill as answers are given, one final check, then yes, or no with change or cancel. 222 tests
- 2026-11-28: free loan amount and purpose; income asked before amount; 3/6/9/12 months; KFS computed from pack `terms`; EMI limited to 50% of income (was 40%; changed after research), max ₹5,00,000. Existing EMIs not counted then
- 2026-11-28: no spoken echo while filling; the final check reads one answer at a time and lights that box
- 2026-11-28: new step 1 simulated Aadhaar upload (user's own step); current monthly EMIs asked and taken out of the 50% limit; random sample credit score meter on loan details (only thing kept in `localStorage`). Not committed
- 2026-11-28: sample score is now 650-900 only; Aadhaar and statement use a real file picker the user operates (file never read, sent or saved; both protected)
- 2026-11-28: sample score now sets the rate (11 / 14.5 / 19%, tiers from the figures the user shared, which were for salaried personal loans); vertical scrollbars hidden
- 2026-11-28: review fixes: hesitations ("I don't know", "wait") are no longer saved as answers; `/%00` gives 400; dead upload action, unused score bands and parameter removed; docs say keyed mode is not built

- 2026-11-28: dashboard rules checked: `.env.example` now lists HOST and PORT; compose publishes `3000:3000`
- 2026-11-28: pushed to the public repo SarthakRoy-1/LoanSathi (commit 4c519c7)
- 2026-11-28: dark phone-banking redesign (home panel, sheet, bottom bar); prototype notice kept; not yet committed or pushed. Aadhaar OCR discussed, not built
- 2026-11-28: Offers, Score and Help are separate pages (hash addresses; phone back button works)
- 2026-11-28: presented as a bank app with sample account, cards, deposits, ads and a profile page (user asked); no payments or login
- 2026-11-28: full sample bank: send money, bills, deposit calculator, card controls, statement filters, notifications, search, reach us (in memory only, Sathi has no access)
- 2026-11-28: Profile has a Settings page with the language choice
- 2026-11-29: renamed to Kiranpath Bank (new logo; one web search found no bank of that name); screens restyled after the user reference photos: offer tiles, carousels with dots, titled headers, logout dialog, bill grid, recurring deposit, card tabs and switches, profile tabs, grouped settings, three-part loan step bar. No mobile, card-digit or PIN fields; no real data from the photos
- 2026-11-29: added `vercel.json` for a hosted copy (live link, optional bonus)
- 2026-11-29: live at https://loan-sathi-six.vercel.app (Vercel, deploys from `main`); real-phone voice test still pending
- 2026-11-29: language greeting and walkthrough; natural questions; repeats a question not heard; only changed answers re-confirmed; minimize; listening and speaking colours; live list of done actions; Phosphor duotone icons and Fluent 3D pictures
- 2026-11-29: speaking colour red; walkthrough with arrows; "no changes" no longer re-reads everything; minimized Sathi keeps running with a wave
- 2026-11-29: `plain.ts` cleans hesitant speech in three languages (fillers, stutters, "no no" corrections, key part of long answers); two possible amounts are asked again. Tested with typed text, not real voices

- 2026-11-29: score meter, rate and instalment now appear after the loan details step (shown and spoken on e-KYC), not while the form is filled

- 2026-11-29: walkthrough card stays on short screens in all languages and says when the device has no voice; voice list loads early and a missing voice is waited for once. Voice not yet checked on a phone

- 2026-11-29: "Tap here to start" arrow after the walkthrough; Sathi waits on upload screens; mic off/on and close/reopen carry on where it stopped; more yes/no and command phrases (bare "ok" or "sure" still not a yes); text boxes take words and number boxes numbers; stronger speech clean-up. Typed and simulated speech only
- 2026-11-29: the language is asked on every load; the walkthrough only until finished or skipped once on that browser
- 2026-11-29: Google Safe Browsing flagged the live site. Added a "Prototype" label to every page; document uploads and OTP typing replaced by sample buttons only the user presses. Fixed: Approve stayed blocked after the consent tick, and a pointed-at button could not be tapped with Sathi minimized

- 2026-11-29: added the address loan-sathi-prototype.vercel.app (same project) after the cleanup; it loaded in Chrome without a warning. The old address was flagged by Google
- 2026-11-30: Hindi and English only (user decision): the third language had no voice in Chrome on the laptop. The Kannada version is kept on the local branch `kannada`

- 2026-11-30: fresh clone from GitHub builds and runs with `docker compose up`, no `.env`; README "Try it in 2 minutes" added (its lines checked as typed text)
- 2026-11-30: saying "spelling" makes Sathi take a text answer letter by letter (`spell.ts`); "my name is wrong" is no longer written as the name. Checked with typed text only, not by voice
- 2026-11-30: replies other than answers now work: "don't cancel" keeps the form; wait, say it again, explain and "what can I change" are handled; a question at a button is explained and presses nothing; checked against the user's sample answers as typed text
- 2026-11-30: a moving "You tap this" arrow marks each step only the user can do (sample buttons, demo OTP, consent ticks, approve, e-sign)
- 2026-11-30: on the e-KYC step Sathi reads score, rate, amount, months, instalment and total one at a time, lighting each on the page
- 2026-12-03: branch `bank-app` (local, not pushed): Kiranpath can be installed as a web app (manifest and icons); the prototype label was checked on every bank page. Sathi still works only on the loan journey. Install on a phone not tried (needs HTTPS)
- 2026-12-03: owner decided Kiranpath is to be a full demo bank with a database. Step 1 done on `bank-app`: `server/bankDb.ts` (built-in SQLite, one made-up customer), `/api/bank`, payments, bills, deposits and card switches survive a reload; a static host falls back to memory. Browser checked; Docker not checked (Docker Desktop off). Next: sample sign-in, more bank pages, loan section, then Sathi on the bank pages
- 2026-12-03: on `bank-app`: sample sign-in (one button, no password), 15 minute idle sign-out, Services page (cheque book, complaints), statement CSV download. Checked in the built-in browser with the built server; Docker still not checked. Owner wants to see it locally before anything is pushed. Next: loan section, then Sathi on the bank pages, then the AI model choice (MiniMax or Claude, not decided)
- 2026-12-03: on `bank-app`: real demo sign-up and sign-in (email, confirm email, mobile, password with live strength meter), scrypt hashes, cookie sessions, lockout, one bank account per customer. Checked in the built-in browser and with `docker compose up --build`. Email and SMS sending (verification, forgot password) is left for the final touch-up stage (owner). Next: loan section
- 2026-12-03: on `bank-app`: terms and conditions at sign-up; laptop layout from 960px; 26 sample bills with categories, auto-pay and paid list; debit and credit card pages with statements, limits, block, rewards and the bank's own advertisements. Checked in the built-in browser at 1280px and 375px; Hindi pages and Docker not rechecked. Next: loan section, then Sathi on every bank page where the safety rules allow (owner)
- 2026-12-03: on `bank-app`: loan section. The user's own e-sign records a demo loan; Loans has offers, EMI calculator, My loans with repayment schedule, pay instalment and pay off. Checked end to end on a throwaway Docker build at 375px and 1280px; Hindi and a real voice run not checked. Only the business loan exists, because the pack has terms for no other. Next: Sathi on every bank page where the safety rules allow
- 2026-12-03: on `bank-app`: full-window laptop layout (sign-in, sign-up, bank, application). Checked at 1440px and 375px in English. Design review given to the owner; its fixes are not started
- 2026-12-03: on `bank-app`: design review fixes. Home is a dashboard, one row of offers instead of repeats, offers below card content, quieter tiles, even columns, shorter sign-up; a blocked card now refuses switch and limit changes on the server; the made-up "Loan instalment" bill removed and sample due dates moved to after 3 Dec; Sathi's Hindi made feminine. Checked at 1440px and 375px, home also in Hindi. Not done: Sathi on bank pages, investments, insurance, email verification, forgot password; Docker not rechecked
- 2026-12-03: on `bank-app`: keyless Sathi on the bank pages (owner: opens pages straight away; only the user presses money and card buttons). Checked by typing in the built-in browser at 1440px (English) and 375px (Hindi); spoken input not tested. Keyed voice and AI (paid) waits for the Round 3 result
- 2026-12-03: on `bank-app`: in the bank Sathi greets as a general helper and asks about the loan only after the user does (says "loan", "do it for me", "start", or presses the home page's apply-by-speaking button) (owner)
- 2026-12-07: on `bank-app`: first piece of Sathi as a B2B service: `server/tenants.ts` (bank list, one-time pairing code, bank key, page tokens) with tests. `.env` made with empty key names (owner fills in Sarvam and OpenRouter keys; model `minimax/minimax-m4`, name not yet confirmed on OpenRouter). Next: embeddable script, admin site, per-bank packs (teammate writes the demo banks' packs)
- 2026-12-07: on `bank-app`: bank-facing HTTP routes (pair, token, pack) in `server/sathiApi.ts`, per-bank pack storage with `validatePack`, wired into `server/index.ts`. Partner brief written in `PartnerBrief.md` (not committed). Next: admin site (register banks, codes, pack upload), then the embeddable script. Port 3000 was held by another process when the preview started, so it ran on 3001
- 2026-12-07: on `bank-app`: `data-token-url` page-token refresh in `web/src/embed/token.ts` (same-origin only, renewed about 13 minutes in or once after a 401; tests in `tests/token.test.ts`), documented in PartnerBrief and README; Kiranpath sets it. Daily cap on keyed calls per bank (`SATHI_DAILY_CAP`, default 1000, UTC day, in memory, over it the page says it uses basic voice), tests in `tests/keyed.test.ts`. Pre-publication audit of both repos: git history has no keys, .env, databases or key files; `npm audit --omit=dev` finds 0 problems in both; ignore files now also cover `*.db`, `sathi-key.json` and `.vercel`. Not yet checked: `docker compose build` (the Docker engine was not running)

## In progress

- Real microphone test of the full journey in Hindi and English, on the laptop and a phone

## Still needed

- A native speaker checks the Hindi text, phrases, yes/no words and number words
- Noto fonts are not bundled yet (system fonts are used)

## Decisions made during the build

| Date | Decision | Why |
|---|---|---|
| 2026-11-27 | Add a loan details form filled by voice | The brief wants the main task done by speaking |
| 2026-11-27 | Voice only; camera moved out of Round 2 | One flow end to end |
| 2026-11-27 | Hindi, English and Bengali; more languages if time permits | Claim only what is tested |
| 2026-11-30 | Ship Hindi and English only | Every language shown should speak in Chrome with nothing to install |
| 2026-11-28 | Compute loan figures from fixed pack terms; limit EMI to 50% of income (RBI microfinance ceiling; user asked for current figures; rate 24% and fee 2% sit inside published NBFC ranges) | A fixed table cannot cover any amount |
| 2026-11-28 | Fill form answers as given, confirm all at the end, cancel restores (user asked; replaces one-yes-then-fill) | The user sees progress while speaking |
| 2026-11-27 | One yes for all form answers after they are read back (user asked) | A yes per answer is irritating |
| 2026-11-28 | Realistic look, but the prototype notice stays (small) | Hiding it would mislead judges and users |
| 2026-11-27 | Full lender-site look, still no login or accounts, demo notice kept | Judges should see a believable product without a false claim |
| 2026-11-29 | Sample score meter animates once per application (about 2 s), skipped for reduced motion | User asked |
| 2026-11-29 | "ok", "sure", "go ahead", "ठीक है", "ঠিক আছে" and similar count as yes (user asked; loosens the earlier rule). A no word anywhere still wins; questions, hesitations and silence are not yes | Users answer this way |
| 2026-11-30 | "That's fine", "I'm ready", "that's right" and their Hindi forms count as yes, as whole replies only (user asked) | Users answer this way |
| 2026-12-07 | `sathi.js` shows its own button, not draggable (the old drag code was made for Kiranpath's phone column). Voice off in a bank's settings also means Sathi does not speak, so it is typed questions and written replies only. A pack with a `site` section needs only the `secret` words of `bankVoice`. Settings are per bank, in the admin site. Admin activity log keeps only the kind of action and bank number, capped at 1000 rows. Admin text stays English only (owner, earlier). Loan-form conversation is not in `sathi.js` yet (it needs a `Host` for each bank's form fields and must not call `.click()` on the bank's page) | Smallest complete B2B step; the safety rule is kept by having no click or typing code at all |
| 2026-12-07 | Kiranpath is kept apart from Sathi: its own folder `Desktop/Kiranpath`, own git, port 3001; Sathi stays on 3000. Kiranpath still carries its own copy of the Sathi widget until the embeddable script exists; Kiranpath files are not yet removed from this repo (needs the owner's OK). New icons and symbols come from Google Material Symbols (fonts.google.com/icons), saved as SVG files in the repo, not loaded from Google at run time (user asked; replaces Phosphor for new work) | Banks are separate customers of Sathi |
| 2026-12-07 | Keyed mode lives on the server only: keys from `.env`, never sent to or shown in a page; per-bank switches default off and need the key; a failed or slow call (8 s) falls back to keyless behaviour with a short note. The model only chooses an id from the bank's pack (page, figure, button, form, help, secret), checked on the server, and never writes shown text; words naming a password, OTP or PIN are never sent. Sarvam shapes from docs.sarvam.ai (speech-to-text `saaras:v4`, text-to-speech `bulbul:v3` voice `shubh`, mp3) | Agents.md section 4; the owner pays per call |
| 2026-12-07 | Forms in `sathi.js` write a box only in `fill.ts` and never press anything (the old "no typing" test now allows exactly that file, and still forbids `.click(`); `fill.ts` and the pack validator both refuse secret boxes; unclear or silence is no; closing the card restores the boxes | Agents.md: write only ordinary answers, each shown as given, final read-back, cancel restores |

## Known problems

- **Page token renewal (found and fixed 2026-12-08, local, not pushed):** a refused token now answers with CORS for a connected bank, and the widget renews when the token has under 2.5 minutes left. The bank's own connector should still not hand out near-expired cached tokens (Kiranpath's does; engine to check). Tested with fakes and a readable 401, not over a real 13-minute session
- Keyed calls (Sarvam, OpenRouter) have been made live (2026-12-08: translate, understand, text to speech, and speech to text through a fake microphone fed with Sarvam audio); a real person on a real microphone and phone has not been tried
- Sarvam's voice speaks 11 languages; Urdu, Assamese, Nepali and the other 9 are spoken only where the device has its own voice for them

## Open questions

- Which extra language comes first, if there is time
- Who the real test users will be

## Confirmed

- 2026-11-27: Round 1 complete (3 of 3); Round 2 build requirements recorded in CONTEXT.md

- 2026-12-07: admin site redesigned as an app shell (sidebar, bank list and detail tabs, dialogs, toasts, Material Symbols icons, light and dark, mobile layout); same API; 505 tests. Checked in a real browser at 1440, 768 and 390px. Not pushed.

- **2026-12-07, later:** per-bank setting `buttonDrag` (off by default): visitors drag the round button anywhere (`web/src/embed/drag.ts`; a tap still opens the card, a drag never does; the card follows, above or below; the place is kept in `localStorage` key `sathi-button`). Checked in a browser against a throwaway Sathi (own database, temporary ports, since removed): drag, no card after a drag, tap opens the card beside the button, place kept after a reload. Also found: a pack without a `site` section (Sathi's own `web/public/journey.json`) keeps the button hidden, with a console warning; Kiranpath's pack is the one with `site`.

- **2026-12-07, icons, interrupt, preview:** all icons now Google Material Symbols (widget `icons.ts`, admin `adminIcons.ts`, Kiranpath `icons.ts`; Phosphor removed). Barge-in and recording use echoCancellation, noiseSuppression, autoGainControl and a learnt noise floor (RMS), and a tap on the mic while Sathi speaks cuts it off and listens. `window.sathi.preview({speaker, tone})` plays a sample (costs Sarvam credits) and the Kiranpath settings card has a play button. Not pushed. Unverified with a real voice.

- **2026-12-08, admin tab icon and title:** `web/public/favicon.svg` (Material Symbols `mic` in white on the teal `--accent` rounded square, linked from `web/index.html`; CSP `img-src 'self'` already allows it, `.svg` mime already served, Vite copies `public/`). Tab title is "Sathi" everywhere, and "Sathi · <bank name>" while a bank is open (`web/src/adminTitle.ts`, set in `admin.ts` on every route and in `adminBank.ts`; reset by the next route or sign-out). Test: `tests/adminTitle.test.ts`. Type check, 572 tests and build pass.

- **2026-12-08, "Apply now" bug, other languages, audit:**
  - *Apply on Loans went to Home:* Kiranpath has two buttons named "Apply now" (`#start` on Home, `#loans-start` on Loans). A tie went to the first, and the model's option list could not tell them apart. Now `siteAsk` breaks ties toward the page the customer is on, `nearest()` in `siteVoice.ts` swaps the model's pick for a same-named button or figure on the current page, and the model's option list says which page every button and figure is on. Tests: `tests/samePage.test.ts`.
  - *Replies stayed English in Kannada and the other languages:* the translate call to OpenRouter (minimax-m4) always failed, because the model's mandatory reasoning used all of `max_tokens: 400` and returned no content (seen live). Translation now goes to Sarvam's `/translate` (`sarvam-translate:v1`, all 22 languages, about 1 s, `numerals_format: international`), with OpenRouter as the fallback (`max_tokens` 2000, effort minimal). The understand call now has `max_tokens` 1500 with effort minimal. The translate route is allowed when the bank uses either Sarvam or AI. The digit check ignores order. A failed translation is no longer cached as English, and a note says so. `MAX_SAY` is 1000 (translated replies run long).
  - *Languages Sarvam cannot voice (ur, ne, as, and others):* Sathi now uses the device's own voice for them when it has one (`speak()` takes any language code), else the existing "no voice" note. A voice-failure fallback also speaks in the customer's language now, not English.
  - Also fixed:
    - A model-understood reply such as "what can you do" was built in the previous language after a switch; it now uses the language just spoken.
    - The highlight ring now follows its element every frame (smooth scroll, the page redrawing). The user's screenshot showed it left behind.
    - "What can you do" mentions forms only when the pack has forms (Kiranpath has none).
  - *Tested locally:* Kiranpath on 3001 paired with a local Sathi on 3000 with the real keys. Verified:
    - Kannada "ಅಪ್ಲೈ ಮಾಡಿ" on Loans lights Loans' Apply now, answers in Kannada and speaks.
    - Tamil balance, Bengali bills and Hindi electricity bill work; Urdu shows Urdu text.
    - An OTP sentence is masked and nothing is sent.
    - English after Hindi is answered in English. The ring tracks the button.
    - All 19 Kiranpath pages render with no errors, and every pack selector exists.
    - The Settings voice preview plays.
    - The admin favicon and "Sathi · Kiranpath Bank" title show.
  - 580 Sathi tests and 168 Kiranpath tests pass, and both builds pass. Not pushed.
  - Local test setup (not committed): `Kiranpath Bank/.env.localtest` (gitignored) and a second `kiranpath` entry in `.claude/launch.json`. The local `data/sathi.db` has the Kiranpath bank and a local test admin.
  - *Not checked:* a real microphone (the browser pane blocks it), and the live site until these are deployed.
- **2026-12-08, full test pass of Sathi and Kiranpath (local, plus read-only live checks; no code changed):** report in `TestReport-2026-12-08.md` (not committed). 254 scripted API checks, ~160 browser checks, fake-microphone voice runs (Kannada, Hindi, noise, talking over Sathi). 56 issues: 4 High (Kiranpath "Apply now" on Loans is a `#` link to Home; page-token renewal broken; decimal point dropped in money boxes; on phones the lit button is off-screen behind the panel), 20 Medium, 32 Low. Spoken Kannada request to answer ≈ 6.3 s. Local test data left: banks 2–7 in data/sathi.db, made-up probe accounts in Kiranpath's local database.
- **2026-12-08, round 2: fixes from the test pass (local, not pushed):** all Sathi-side issues in `TestReport-2026-12-08.md` fixed except S-08/S-23/S-27 (the bank's code or pack) and S-31/S-39 (cosmetic); K-issues left because the partner's engine replaces Kiranpath. Token renewal, card moves above a lit element, bottom-bar-aware button lift, page-language greeting, large choice buttons, newest-request-only, noise floor, interruption keeps the microphone, TTS cache, translated labels; server: pairing per address, limits only before paid calls, Hindi names, admin password and email rules, 404s, log only real changes, busy vs locked; admin: PUBLIC_ORIGIN line, unsaved warning, password confirm, dialog focus, wrapping tabs, keep-alive. Test pack moved to `tests/fixtures/journey.json`. 589 tests, build pass. Not checked: a real microphone or phone, a 13-minute session, the live sites.

- **2026-12-08, partner's Bank Studio engine reviewed (local, nothing committed):** engine received as `Bank-Studio-engine.zip`; reviewed in a copy outside the repo (`Desktop\BankEngine-review\`). Report: `EngineReview-2026-12-08.md`. Verdict: close, not ready as shipped; ready for a live rehearsal with patches 01 to 07 (in `BankEngine-review\patches\`). Blockers found and patched: no `data-token-url` so the token is never renewed (keyed mode dies after ~15 min), the dock layout's floating tab bar hidden from Sathi's bottom-bar lift, and no way to host on Vercel (key only in a file, no handler export, shared rate limit behind a proxy). Also fixed: Devanagari digits in transfer and FD amounts, PIN pad missing from `protect`. Not fixed: Sathi drops decimals in money boxes (100.50 becomes 100); `/sathi-token` has no sign-in check; all banks share Lumen's pack, terms and customer. Optional Sathi-side patch 08 (bar tolerance in `barHeight()`) not applied. Not tested: real Sathi, real phone and microphone, real Vercel, a 13-minute session, the Python Playwright suites.

- 2026-12-08: Applied engine patch 08 (barHeight tolerance 24 px for floating bars, panel.ts) and fixed decimals: parseAmount now refuses 100.50 instead of reading 100 (numbers.ts, test in tests/fixes2.test.ts). 590/590 tests pass. Not committed.

- 2026-12-09: the name Sathi is respelled for the voice (`forVoice` in speech.ts, used for device and Sarvam voices): साथी / Saathi / সাথী / ಸಾಥಿ ... so it is said saa-thee, not Sath-ee. Screen text unchanged. Not yet heard on a real phone. 591/591 tests.
- 2026-12-09: Sathi's built-in lines (strings.ts) rewritten to sound spoken, not robotic (hi + en); tests updated to the new wording. All lines listed in SathiLines.md with proposed natural versions of the pack lines (ui, explain) for the partner to put in the Lumen pack template. 591/591 tests.
- 2026-12-09: owner's copy corrections applied: strings.ts (डिब्बे -> खाने, noSecrets, refused, review, finished, basicMatch) and the Lumen pack (ui privacy/micDenied/noVoice/greeting/otpWarning, 21 explain lines incl. tenure now says longer term = lower EMI but more interest) in the engine source (tools/make-pack.py, public/journey.json, studio/template.json, bank-studio.html, 4 generated banks). Engine edits not committed (not a git repo here); generated/*.zip still old; the pack stored in Sathi admin/Turso still has old wording until re-uploaded. SathiLines.md is now out of date. 591/591 tests.
- 2026-12-09: widget restyled (embed.css only, no logic): glass panel with edge and blur, gradient round button, status dot with glow, chip-style choices and language buttons, focus rings, enter animation (off under reduced motion). Checked in a static preview in Chrome, not on a bank page; admin site left as it was (already polished). 591/591 tests, build ok.
- 2026-12-09: widget now has minimise, expand (tall panel on the right with the whole conversation, in memory only) and restore buttons in the header; minimised = round button ringed green/red while Sathi listens/speaks, keeps going; expanded goes back to the small card if Sathi lights something behind the panel. Verified in a Chrome test page with real panel code; no DOM unit tests for the panel exist. Not pushed.
- 2026-12-09: widget greets a signed-in customer by name (script tag gets data-name and data-user from the bank), shows a one-time walkthrough per customer (Sathi card steps in strings.ts TOUR, then the bank elements marked data-sathi-tour, hi/en via data-sathi-tour-hi/-en), and window.sathi.prefs/tour let the bank settings page customise: speak aloud, greet by name, what to call me, button side, replay tour (kept in localStorage). Kiranpath has a "Sathi settings" card (sathiSettings.ts). Checked in a test page only; not pushed. Speaker identification not built (needs consent, biometrics rules).
- 2026-12-09: fixed "[object Object]" in the no-match line (engine packs give helpline per language; panel now accepts string or {hi,en}); replies faster (short hi/en requests skip the model when the pack matches, label translation no longer blocks the reply, end-of-speech pause 900 to 700 ms); engine packs (make-pack.py, Lumen and 4 generated banks) got Choose buttons for the 3 credit cards so Sathi can point at the card named. Not pushed; generated zips and the admin-uploaded packs still old.
- 2026-12-10: demo banks now give Sathi the customer name and id (engine src/main.js, Lumen and 4 generated banks; they must be redeployed). Walkthrough opens by itself on a first visit, covers what Sathi can do and each heading of the bank menu, moves on by itself, mic off meanwhile. Warmer: time-of-day greeting by name, fixed small-talk replies (hello, how are you, thanks, confused, bye; local and model intents chat:*), kinder no-match with the helpline on screen. Checked in a test page, not with real voice; not pushed.
- 2026-12-10: pushed the 4 engine banks (Dharia, Jivani, Samora, Zorona repos); Vercel redeployed them and app.js gives Sathi the name. Greeting now varies on every opening (dfe748e). Sathi commits 1c30a8c, a2f38b3, dfe748e not pushed. Voice ID proposed, waiting for approval: @huggingface/transformers 4.3.2 + onnx-community/wespeaker-voxceleb-resnet34-LM model_quantized.onnx (6.7 MB, CC-BY-4.0), on device, 5 phrases, max 2 voices, unknown voice fires an event so the BANK asks for MPIN/password on its own screen (Sathi never takes it).
- 2026-12-10: voice enrolment sentences for the 11 Sarvam languages, picked by device language (web/src/embed/phrases.ts), not wired into any screen yet; translations need native review. Voice ID itself still waits for dependency approval.
