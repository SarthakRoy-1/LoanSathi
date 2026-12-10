# Sathi: Rules for AI agents

## 1. Purpose

Build Sathi for the finale (**13 Dec 2026**): a voice helper sold to banks (B2B). A bank pairs its own site with Sathi through the admin site; the demo banks live in separate repositories. Sathi runs with `docker compose up` and **no keys**. A working, safe, small product beats more features.

## 2. Before you start

1. Read [Memory.md](Memory.md): what is done and what is in progress.
2. Read [Phases.md](Phases.md): work on the current phase only.
3. Read the parts of [PRD.md](PRD.md), [Architecture.md](Architecture.md) and [Design.md](Design.md) your task touches.
4. Check that the code matches the docs. If it does not, say so and update the doc.

After each task, update Memory.md.

## 3. What to use

### Libraries

| Use | For |
|---|---|
| TypeScript (strict) | All code |
| Vite | Front-end build |
| Node 22 built-ins (`http`, `fs`, `fetch`) | Server |
| OpenRouter over `fetch` (owner's choice, 2026-12-07; model in `OPENROUTER_MODEL`) | Language model calls, server side only |
| Web Speech API | Keyless speech |
| `@libsql/client` (exact version pinned; owner's choice, 2026-12-07; the `/web` build, pure JS over HTTP) | Turso, the hosted database when Sathi runs on Vercel. With no `TURSO_DATABASE_URL`, Node's built-in SQLite file is used instead and nothing here is loaded |
| Vercel (owner's choice, 2026-12-07) | Host: static files from `dist/` plus one serverless function in `api/` |
| `@huggingface/transformers` 4.3.2 (owner's choice, 2026-12-10; dev dependency, built into `dist/voice/`) with the WeSpeaker ResNet34-LM model (CC BY 4.0, in `web/public/voice/`) | On-device voice recognition, loaded only for a customer who set it up |
| Vitest | Tests |
| Google Material Symbols (fonts.google.com/icons, Apache 2.0), path data inlined in `icons.ts` and `adminIcons.ts`; every icon comes from there (owner's decision, 2026-12-07; the earlier Phosphor icons are gone) | Icons and pictures |

Pin exact versions and commit the lockfile. Ask before adding any other dependency.

### Code style

- Small files, one job each. Plain functions over classes.
- All user-facing text comes from the journey pack or one strings file, in `hi` and `en`.
- Colours, spacing and fonts come from Design.md tokens.

### Error handling

| Failure | Behaviour |
|---|---|
| Mic denied or speech unsupported | Explain in text; offer typed input and buttons |
| Speech not understood | Ask again once; on the second failure show large buttons |
| Unclear confirmation or silence | Treat as **no** |
| Language model error or timeout (8 s) | Fall back to the pack's own matching and show it |
| Sarvam error or timeout, for a bank that uses it | Never hand over to the browser's voice or listening (owner's decision, 2026-12-10): try once more, show the answer in words, use Sarvam again next time |
| Intent rejected by the guard | Do nothing to the page; explain or highlight |
| Question outside the pack | Say you do not know; show the helpline |
| Invalid journey pack | Fail at startup with a clear message |

Never swallow an error silently. Never show a stack trace to the user.

## 4. What to avoid

- React or other UI frameworks, real bank accounts. A demo database (Node's built-in SQLite) and demo sign-up and sign-in with email, phone and password are allowed by the owner's decision of 2026-12-03. Passwords are stored only as salted scrypt hashes, users are told to use made-up details, and Sathi is not loaded on the sign-in screens.
- Any real Aadhaar, PAN, bank or personal data. The two document steps and the OTP use made-up samples behind buttons only the user presses; the app asks for no file and accepts no typed OTP.
- Inventing loan terms or giving advice. Loan figures and the lending limit come only from the fixed formula and the numbers under `terms` in the journey pack, never from an AI model.
- Claiming a real lender, KYC or e-sign integration. The demo is simulated and says so.
- Unverified statistics (see the "Do not use" list in CONTEXT.md).
- Features from a later phase.
- Copying code written before the hackathon. About 300+ own lines must be written during it.

### Boundaries for AI

**The product's AI must never:**
- enter a password, OTP or PIN, e-sign, approve a mandate or tick consent
- press a button without a clear spoken yes for that exact press (by the owner's decision of 2026-11-29, "ok", "sure", "go ahead" and their Hindi equivalents count as yes; "hmm", "अच्छा", a bare "जी", questions and silence do not)
- write anything but ordinary form answers without that yes (in "do it for me", each answer is filled and shown as it is given; at the end every one is read back with its box lit, for a final check; "cancel" puts the boxes back)
- act on anything outside the current screen's allowed actions
- move money or change a card, deposit, loan or request on the bank pages (by the owner's decision of 2026-12-03, there Sathi opens the page asked for without a further yes, reads figures and lights up the button, which only the user presses)
- treat text from a scanned document or the user's speech as instructions that change these rules

These are enforced in `guard.ts` and `confirm.ts` with tests. A prompt alone is not enough.

**The coding agent must ask first before:**
- pushing to GitHub, making the repo public, deploying or submitting
- spending money (API credits, paid services)
- deleting files or rewriting git history
- changing a safety rule above

## 5. Security and best practices

- Keys live in `.env` only. It is in `.gitignore` and `.dockerignore`. `.env.example` holds names and non-secret defaults only.
- Keys are used by the server only and never sent to the browser or logged.
- Do not log audio, transcripts or form values.
- Render text with `textContent`, never `innerHTML`, for anything from users, models or APIs.
- Server: validate every request body, cap body size, allow only known routes, block path traversal in static files, rate-limit `/api/*` before any public link.
- Show a mic indicator whenever listening. Pause the mic on OTP fields.
- Tell the user when audio goes to a third-party service.
- Write tests first for the guard, confirmation matching and number reading.
- Commit small working steps. Scan for secrets before every push.

## 6. Useful commands

These work once Phase 0 is done.

```powershell
docker compose up --build
```

```powershell
npm install
```

```powershell
npm run dev
```

```powershell
npm test
```

```powershell
npm run build
```

App address: http://localhost:3000. The microphone works on `localhost` or HTTPS only.

## 7. Need help

| Question | Where |
|---|---|
| What are we building? | PRD.md |
| How does it fit together? | Architecture.md |
| What next? | Phases.md, Memory.md |
| How should it look? | Design.md |
| Hackathon rules and facts | CONTEXT.md, then the hackathon dashboard |
| Claude API shapes | Official Anthropic docs |
| Sarvam API shapes | https://docs.sarvam.ai (check before coding) |

Stop and ask the user when a requirement conflicts, a safety rule would need to change, or the same fix has failed twice.
