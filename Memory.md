# Sathi: Memory

Not needed before building starts. Once it does, **update this after every task** and keep it short.

## Current state

- **Last updated:** 2026-11-27
- **Current phase:** Phase 4 built, plus the lender-site look; real-microphone test pending (only English tried)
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

- Bengali voice: this laptop has no Windows Bengali voice. The app now waits for voices to load, prefers natural ones and stays silent (with a note) rather than using another language's voice. Natural Bengali audio not yet confirmed in any browser
- 2026-11-28: phone-first redesign: lender renamed Vyapar Kiran, one 430px layout, tap chips, bottom-sheet Sathi, drawn shop picture; demo banner removed, notice kept in footer, OTP box and final screen (user asked for a realistic site). Android repeated-result fix. 210 tests; checked in the built-in browser at phone and desktop size
- 2026-11-28: committed (8a6049c); fresh clone built with no cache and served the page with no keys. Not pushed: no GitHub repo yet

## In progress

- Real microphone test of the full journey in Hindi, English and Bengali, on the laptop and a phone

## Still needed

- A native speaker checks the Hindi and Bengali text, phrases, yes/no words and number words
- Noto fonts are not bundled yet (system fonts are used)

## Decisions made during the build

| Date | Decision | Why |
|---|---|---|
| 2026-11-27 | Add a loan details form filled by voice | The brief wants the main task done by speaking |
| 2026-11-27 | Voice only; camera moved out of Round 2 | One flow end to end |
| 2026-11-27 | Hindi, English and Bengali; more languages if time permits | Claim only what is tested |
| 2026-11-27 | One yes for all form answers after they are read back (user asked) | A yes per answer is irritating |
| 2026-11-28 | Realistic look, but the prototype notice stays (small) | Hiding it would mislead judges and users |
| 2026-11-27 | Full lender-site look, still no login or accounts, demo notice kept | Judges should see a believable product without a false claim |

## Known problems

- None yet

## Open questions

- Which extra language comes first, if there is time
- Who the real test users will be

## Confirmed

- 2026-11-27: Round 1 complete (3 of 3); Round 2 build requirements recorded in CONTEXT.md
