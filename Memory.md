# Sathi: Memory

Not needed before building starts. Once it does, **update this after every task** and keep it short.

## Current state

- **Last updated:** 2026-11-27
- **Current phase:** Phase 3 built, real-microphone test pending (next: that test, then Phase 4)
- **File being worked on:** none

## Completed

- Planning documents: CONTEXT, PRD, Architecture, Agents, Phases, Design
- Phase 0 (2026-11-27): git repo (no commit yet), Vite + TypeScript, static server (`server/app.ts`), 8 tests passing, Dockerfile, compose file, README
- Verified: clean `npm ci` and build; server serves the page with no keys

- 2026-11-27: `docker compose up --build` passed with no `.env` (Docker Desktop 4.100.1); page and script return 200 at localhost:3000

- 2026-11-27: Phase 1: six screens drawn from `journey.json` (hi, en, bn), six fake offers, language switch, 35 tests; journey completed in the browser at 360px and 320px

- 2026-11-27: Phase 2: `numbers.ts`, `confirm.ts`, `guard.ts` with tests (hi, en, bn)
- 2026-11-27: Phase 3: Sathi widget, keyless rules brain, highlight, captions, fallback buttons, typed input, mic pause on OTP; 119 tests; checked in Chrome with simulated speech

## In progress

- Phase 3 done-check: real microphone test in Hindi, English and Bengali on the laptop and a phone

## Still needed

- A native speaker checks the Hindi and Bengali text, phrases, yes/no words and number words
- Noto fonts are not bundled yet (system fonts are used)

## Decisions made during the build

| Date | Decision | Why |
|---|---|---|
| 2026-11-27 | Add a loan details form filled by voice | The brief wants the main task done by speaking |
| 2026-11-27 | Voice only; camera moved out of Round 2 | One flow end to end |
| 2026-11-27 | Hindi, English and Bengali; more languages if time permits | Claim only what is tested |

## Known problems

- None yet

## Open questions

- Which extra language comes first, if there is time
- Who the real test users will be

## Confirmed

- 2026-11-27: Round 1 complete (3 of 3); Round 2 build requirements recorded in CONTEXT.md
