# Sathi: Build phases

> **2026-12-07:** Sathi is now a B2B service and the Kiranpath demo bank moved to its own repository. Parts below about the bank screens describe the Round 2 build; README.md and Architecture.md section 3 show what this repo holds now.

Do one phase at a time, in order. A phase is finished only when its **Done when** checks pass. Then update [Memory.md](Memory.md). Feature IDs refer to [PRD.md](PRD.md).

Deadline: **Nov 30, 11:59pm**, one submission.

## Phase 0: Skeleton (Nov 27)

- git init, `.gitignore`, `.dockerignore`, `.env.example`
- Vite + TypeScript, Node server, Vitest
- `Dockerfile`, `docker-compose.yml`, short README

**Done when:** `docker compose up --build` shows a page at localhost:3000 with no `.env`.

## Phase 1: DemoLoan app (Nov 27) — F1

- Six screens with fake data, including the loan details form, styled from [Design.md](Design.md)
- `journey.json` with Hindi and English text and the offer list, and a validation test

**Done when:** the journey completes by hand at 360px width.

## Phase 2: Safety core (Nov 27) — F6

- `guard.ts`, `confirm.ts`, `numbers.ts` with tests first

**Done when:** tests prove protected fields cannot be acted on, unclear answers mean no, the form's spoken numbers are understood, and 1,25,000 is read the Indian way in both languages.

## Phase 3: Keyless voice (Nov 27) — F2, F8, F9, F10

- Widget, captions, browser speech, rule-based brain, highlight, language switch, fallback buttons

**Done when:** in Chrome, a spoken question highlights the right field and is answered in Hindi and English.

## Phase 4: Two modes, voice form and KFS (Nov 28) — F1a, F3, F4, F5, F7

- Mode question, confirm then act, visible action, undo, loan form by voice, KFS explanation and check question

**Done when:** one full journey works by voice in each mode, and OTP, mandate and e-sign are left to the user.

## Phase 5: Keyed mode (Nov 28) — F11

- `/api/mode`, `/api/stt`, `/api/turn`, `/api/tts`; timeouts and fallback

**Done when:** it works with keys, and removing the keys or breaking the network returns to keyless without a crash.

## Phase 6: Extras (Nov 29, only if phases 0 to 5 pass) — F12, F13

In this order: more languages (one at a time), then a live link. No camera in Round 2.

**Done when:** the full journey has been tested in each added language, or that language is removed.

## Phase 7: Fresh-clone test and fixes (Nov 29)

- Clone into an empty folder and run with no keys
- Test noise, silence, "no", mic denied, slow network
- A few real users finish the task unaided; note what failed
- Secret scan; count own lines (300+); README with run steps, architecture and limits
- Feature freeze at the end of the day

**Done when:** every PRD success metric has been checked and recorded.

## Phase 8: Submit (Nov 30)

- Public GitHub repo
- Demo video, 3 minutes or less, public or unlisted
- Pitch deck PDF (teammate)
- Open every link in a private window
- Submit by evening

**Done when:** the user has submitted. The agent never submits.

## Checkpoints (target times)

| When | Check | If it fails |
|---|---|---|
| Nov 27, end of day | Keyless voice answers in Hindi and English | Nothing else starts until it works |
| Nov 28, 6 pm | Full journey by voice, no keys, both modes | Drop keyed mode |
| Nov 28, 10 pm | Keyed mode stable | Drop it; submit keyless |
| Nov 29, 6 pm | Feature freeze | Remove anything untested |
| Nov 30, 6 pm | Submitted | Deadline is 11:59pm; keep the buffer |

## If time runs short

Cut in this order: live link, extra languages, keyed mode. Never cut keyless mode or the safety rules.

## Outside the build (owner)

| By | Task | Owner |
|---|---|---|
| Nov 27 | First commit; free up disk space | Technical (approval needed to commit) |
| Nov 28 morning | Sarvam and Anthropic keys in a local `.env`, never in chat | Technical |
| Nov 28 | Decide which planning files stay out of the repo; create the GitHub repo (private) and push | Technical (approval needed to push) |
| Nov 28 | Open the submission form to see its fields; do not submit | Technical |
| Nov 28 | Native speakers check Hindi text | Both |
| Nov 28 | Deck draft | Teammate |
| Nov 29 | A few real users test; video script | Both |
| Nov 30 | Make repo public, record video, upload, final deck PDF | Both |
| Every day | Build by voice with Wispr Flow and record short clips | Technical |

## Phase 9: Finale (13 Dec) — current phase

- Build is complete and live (Sathi and five demo banks); see DONE.md
- Owner: test by speaking on a laptop and an iPhone with two people; pair Jivani, Samora and Dharia; set `SATHI_DAILY_CAP`; check OpenRouter and Sarvam credit; re-upload the four bank packs; native speakers check the Hindi and the voice sentences; rehearse the demo
- Agent: bug fixes only

**Done when:** the demo runs end to end by voice on the device that will be used on the day.

