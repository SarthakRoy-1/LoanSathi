# Sathi: Architecture

Requirements are in [PRD.md](PRD.md). This is the planned design; update it when the code differs.

**Built so far (2026-12-10):** the admin site, bank pairing and the bank API, `sathi.js` with keyed mode, forms, walkthrough, on-device voice recognition (`voiceMatch.ts`, `voiceModel.ts`, built to `dist/voice/`), meaning-first understanding, rate limits and caches (`limits.ts`, `limiter.ts`, `cache.ts`), and results/pop-up reading (`popup.ts`). It runs live on Vercel (region bom1) with Turso. Section 1 describes this; the turn-by-turn description in section 2 is for the older loan-form journey (`session.ts`), which `sathi.js` does not use.

## 1. System overview

One container. A small Node server serves the admin site and `sathi.js`, answers the banks' API, and, only when a key is set and the bank has switched it on, calls Sarvam and OpenRouter on a page's behalf so keys never reach a browser.

```
A bank's page (its own site)             Sathi's Node server                  External (keyed mode only)
┌───────────────────────────────┐       ┌───────────────────────────────┐
│ the bank's controls           │       │ admin site, sathi.js           │
│ sathi.js (Shadow DOM)         │ token │ GET  /api/sathi/pack           │
│  speech ─► match ─► reply ─►  │ ────► │ POST /api/sathi/stt   (audio)  │──► Sarvam speech to text
│  open / read / light / fill   │       │ POST /api/sathi/tts   (text)   │──► Sarvam text to speech
│ the bank's pack (JSON)        │       │ POST /api/sathi/understand     │──► OpenRouter (model from env)
└───────────────────────────────┘       └───────────────────────────────┘
```

| Concern | Keyless mode | Keyed mode |
|---|---|---|
| Speech to text | Web Speech API `SpeechRecognition` | Sarvam |
| Understanding | Phrase matching from the pack (a figure asked for beats a page), by `siteVoice.ts` | OpenRouter picks one id from the pack's own pages, figures, buttons and forms (plus help, secret); the server checks it against the pack and anything else is "unknown"; phrase matching still answers when it is unsure |
| Text to speech | `speechSynthesis` | Sarvam; never the browser's voice (a failed reply is shown in words) |
| Switches | none | Per bank in the admin site, off by default, and only when the server has the key; with a key missing the page uses keyless behaviour; a failed model call uses phrase matching; a failed Sarvam call shows the answer in words |

Chrome's speech recognition needs internet and sends audio to Google's service. Say so in the app. Browser language codes: `hi-IN`, `en-IN`. If the device has no Hindi voice, captions still show.

## 2. Data flow and architecture

### Keyed mode and forms on a bank's page (built)

- A request is typed or spoken. With "better voice" on, `cloud.ts` records it (MediaRecorder, stopping after a pause, at most 12 seconds) and `POST /api/sathi/stt` returns text; the reply is spoken from `POST /api/sathi/tts` audio. Sarvam is tried again on the next turn; the page never hands over to browser speech. On a page with a PIN pad or password box the microphone is closed.
- Words that name a password, OTP or PIN are matched on the page first and never sent. With "AI understanding" on, the rest goes to `POST /api/sathi/understand`, which returns only an id that exists in the pack; the page maps it to the same replies phrase matching returns. The model never writes text the page shows; figures are read from the page.
- Every keyed route needs a page token and the bank's registered web address, 4 KB of JSON or 1 MB of audio at most, and is limited per address and per bank. The audio, the words and the values are never logged.
- A form (`site.forms`) is filled by `forms.ts`: ask a box, `fill.ts` writes the answer (events `input` and `change`), light it, next. All boxes are read back with each lit; yes keeps them and lights submit; no or unclear asks which to change; cancel or closing restores the first values. `fill.ts` refuses password, one-time-code, card, file, tick, hidden, locked and `protect` boxes, and `validatePack` refuses a pack that lists one.

### One turn

1. User speaks. The mic is muted while Sathi is speaking.
2. Speech becomes text.
3. If Sathi is waiting for a confirmation, `confirm.ts` matches yes or no by keyword. The LLM is never asked. Anything unclear is **no**.
4. Otherwise the brain (rules or Claude) returns an intent.
5. `guard.ts` validates the intent against the journey pack.
6. Sathi speaks and shows captions, then highlights, or asks for confirmation.
7. After a clear yes, `actions.ts` performs the one action and records how to undo it.

### Intent contract (both brains return this)

```json
{
  "say": "I will fill your loan amount as twenty thousand rupees. Shall I?",
  "fieldId": "loan_amount",
  "action": "fill",
  "value": "20000"
}
```

`fieldId`, `action` and `value` are optional. With no `action`, nothing on the page changes.

### Guard rules (enforced in code, not in the prompt)

- `fieldId` must exist on the **current** screen.
- `action` must be in that field's `actions` list.
- A field marked `protected` can only be highlighted.
- `value` must pass the field's validation.
- In guide mode, or before a mode is chosen, every action becomes a highlight.
- Form answers are filled silently as they are given, then read back one at a time, each box lit, for one final check: yes confirms; no offers change or cancel, and cancel restores the boxes. Every button press needs its own confirmation.

### Session state

```
idle → choosing_mode → listening → thinking → speaking → listening
                                         └→ awaiting_confirm → acting → listening
```

Sign up and sign in (`login.ts`, `authRules.ts`, `server/auth.ts`): email or mobile with a password, stored as a salted scrypt hash; the session is a random token in an `HttpOnly`, `SameSite=Strict` cookie, kept hashed, one per account, ending after 30 idle minutes, 8 hours or sign-out; five wrong passwords lock the account for 15 minutes; the page also signs out after 15 idle minutes (`idle.ts`). Sathi is added only after sign-in. There is no email or SMS check yet, so addresses and numbers are not verified. A static copy has no server and offers only a sample button. Each customer's demo bank account (balance, statement, paid bills, deposits, auto-pay choices, card switches, daily limits, blocked cards, credit card dues, reward points, cheque book and complaint requests) is kept in SQLite on the server (`server/bankDb.ts`, `GET`/`POST /api/bank`, signed in only); the rules are in `web/src/account.ts`, used by both sides. All of it is made up. Without a server (static hosting) it stays in memory. The loan form lives in memory in the browser and is not saved. The one exception: when the user presses e-sign themselves, the demo loan's amount, period and rate are recorded in their account (`loan` action; the rate must be one the pack offers, and the server works out every figure). At most five are kept. The Loans page shows them with a repayment schedule on the reducing balance (`schedule` in `journey.ts`; the last instalment takes the rounding), lets the next instalment or the whole principal still owed be paid, and has an instalment calculator. Two items are stored in `localStorage`: the random sample credit score (`score.ts`) and a flag that the walkthrough has been seen (`welcome.ts`).

Sathi on bank pages (`sathi/bankVoice.ts`): a pure function matches the words against `bankVoice` phrases in the journey pack, in a fixed order of topics, and returns the page to open, a sentence built from the account, and the part to light up. It returns no actions, so nothing there can be pressed or changed, and any waiting "yes" is dropped. Words with OTP, PIN, password or CVV are masked and answered with a warning. Unmatched words go to the loan conversation on home only.

Banks as customers (`server/tenants.ts`, started 2026-12-07, owner's plan: Sathi is a B2B service): each bank is registered with a name and its web address. The admin makes a one-time pairing code (only its hash is kept, valid 10 minutes, ten wrong tries a minute stops guessing); the bank's server spends it from its registered address and receives a key that is worked out from a master secret and a counter, so no key is stored. The bank's server signs a request with that key to get a page token (15 minutes, checked against the page's web address). A key lives only on the bank's server, never in its pages. Disconnecting, disabling or pairing again changes the counter and ends the old key and tokens. Not yet built: the admin site, the embeddable script, per-bank packs.

Bank-facing routes (`server/sathiApi.ts`, all JSON, answered before the demo bank's own): `POST /api/sathi/pair` {code, origin} gives {siteId, key}; `POST /api/sathi/token` {siteId, stamp, body, signature} gives a page token, where the signature is HMAC-SHA256 of `stamp.body` with the key, in hex, and the stamp is within five minutes; `GET /api/sathi/pack` with `Authorization: Bearer <token>` returns that bank's journey pack, and CORS allows only the web address the token was made for (the browser's first question is answered for any connected bank's address). A bank's pack is checked by `validatePack` when stored (`setPack`, at most 500 KB) and a refused pack changes nothing. The pack cannot unlock the never-list: `guard.ts` still treats those controls as the user's alone. There is no way yet to register a bank or make a code except in code; the admin site is next.

### Journey pack shape

```json
{
  "app": "DemoLoan",
  "helpline": "demo number",
  "screens": [
    {
      "id": "ekyc",
      "explain": { "hi": "...", "en": "..." },
      "fields": [
        {
          "id": "otp",
          "selector": "#otp",
          "protected": true,
          "actions": [],
          "explain": { "hi": "...", "en": "..." },
          "phrases": { "hi": ["..."], "en": ["where does the otp come from"] }
        }
      ]
    }
  ],
  "offers": [
    { "amount": 20000, "tenureMonths": 12,
      "kfs": { "emi": 0, "totalPayable": 0, "interestRate": 0, "fees": [] } }
  ]
}
```

Allowed actions: `fill`, `select`, `scroll`, `next`.

The real pack is [tests/fixtures/journey.json](tests/fixtures/journey.json); it also holds `languages`, `ui` strings and each field's `type` and `label`. Field `phrases` are added in Phase 3. Every field's DOM id equals its field id.

Screens, in order: `welcome`, `aadhaar_upload`, `loan`, `ekyc`, `statement`, `mandate`, `kfs`.

Protected fields: `aadhaar`, `aadhaar_file`, `statement_file`, `otp`, `mandate_consent`, `mandate_approve`, `kfs_consent`, `esign`.

Loan form field IDs, in order: `name`, `business`, `monthly_income`, `existing_emi` (0 allowed; its `zero` and `none` phrases mean 0), `loan_amount`, `purpose`, `tenure` (3, 6, 9 or 12 months). Amount and purpose are free entries. `journey.ts` works out the KFS from `terms` in the pack (reducing-balance EMI, fee, GST, APR) and limits the loan so the new EMI is at most 50% of monthly income minus current EMIs, capped at ₹5,00,000.

Languages are keys in the pack (`hi`, `en`). Adding one means adding its text, phrases, number handling and speech check, with no new screen code.

## 3. Folder and file structure

As built on 2026-12-07. Sathi is a B2B service; the demo banks are separate repositories.

```
Sathi/
  docker-compose.yml  Dockerfile  .env.example  .gitignore  .dockerignore
  README.md  PartnerBrief.md  PRD.md  Architecture.md  Agents.md  Phases.md  Design.md  Memory.md
  server/
    index.ts              # opens data/sathi.db, checks SATHI_PUBLIC_URL, makes the first admin from .env, starts the server
    app.ts                # static files (admin site and dist/sathi.js), security headers, hands /api/ requests to the handlers
    config.ts             # the public address (validated) and which keys are set (never their values)
    tenants.ts            # banks: one-time pairing code, key worked out from the master secret, page tokens, packs, settings
    sathiApi.ts           # what a bank's server and pages call: /api/sathi/pair, /token, /pack (pack and settings), /stt, /tts, /understand
    keyed.ts              # Sarvam and OpenRouter calls (keys from env, fake fetch in tests), the options the model may choose, checking its answer
    admin.ts              # admin sign-in, banks, settings, status, admins, password, activity: /api/admin/*
    activity.ts           # the log of admin actions (kind of action and bank number only)
    seo.ts                # robots.txt, sitemap.xml and the /about tags (made at build from SATHI_PUBLIC_URL), one address per page
  web/
    index.html            # the admin site (noindex)
    about.html  about.css # the one public page, /about: static, no script
    src/
      admin.ts  adminCall.ts  adminBanks.ts  adminPeople.ts  admin.css   # admin page: sign-in, banks, status, admins, activity
      journey.ts          # pack types, the optional site section, validation (also used by the server)
      dom.ts  icons.ts  idle.ts
      embed/              # sathi.js: main.ts (reads its own script tag, fetches the pack), panel.ts (button and card in a Shadow DOM),
                          # siteVoice.ts (what was said to a reply), page.ts (open a page, read text, find an element), embed.css,
                          # cloud.ts (record, Sathi's keyed routes, server voice), forms.ts (the form conversation), fill.ts (the only code that writes a box),
                          # strings.ts (texts for keyed notes and forms, hi and en)
      sathi/              # speech, plain, numbers, match, text, brain, capture, session, guard, confirm: shared with the loan conversation
    public/
      journey.json        # sample pack used by the tests
  tests/
```

`vite build` makes the admin site and `vite build --mode embed` adds `dist/sathi.js`: one classic script (IIFE) with a fixed name, its CSS inside it, loaded by a plain script tag on a bank's page. The admin and bank handlers each answer only their own `/api/` prefix and return false otherwise, so `index.ts` chains them. The server needs only `server/` and `web/src/journey.ts` at run time.

On a bank page: the script finds Sathi's address from its own `src`, fetches `/api/sathi/pack` with the page token (CORS answers only the bank's registered address), and mounts. Pages are opened with a hash change or a same-site path (a pending note in `sessionStorage` names the figure or form to show after a load); figures are read with `textContent`; buttons are lit by a box drawn in the Shadow DOM, placed in the corner and at the lift the admin chose (set through the CSSOM, so a bank's `style-src` is untouched). Nothing on the bank's page is clicked; boxes are written only by `fill.ts` while filling a form the customer asked for.

## 4. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript everywhere | One language for a two-day build |
| Front end | Vanilla TypeScript with Vite | Widget must drop into any site without a framework |
| Server | Node 22, built-in `http` | Four routes do not need a framework |
| Speech | Web Speech API; Sarvam with keys | Keyless must work |
| LLM | OpenRouter over `fetch`, model from `OPENROUTER_MODEL` (owner chose `minimax/minimax-m4`, which is in OpenRouter's public model list); no SDK | Owner's choice; no new dependency |
| Tests | Vitest | Works with Vite |
| Database | One async adapter (`server/db.ts`): Turso through `@libsql/client/web` when `TURSO_DATABASE_URL` is set, else a local file with `node:sqlite` at `DB_PATH`. Same SQLite SQL on both; tables made by `CREATE TABLE IF NOT EXISTS` (`server/schema.ts`) on every start | Vercel has no persistent files; local and Docker need no keys |
| Run | Docker Compose, port 3000 (local file database); or Vercel (owner's choice, 2026-12-07): static files from `dist/` and one function `api/index.ts` that hands every `/api/*` request to the same handlers (`server/boot.ts`, `server/app.ts`) | Submission requirement; public link |

**State on Vercel.** Anything that must be seen by every function instance is in the database: banks, packs, settings, the master secret, admin sessions (only a hash of the cookie), sign-in lockouts, wrong pairing codes (ten a minute for the whole service), activity, and the keyed-call count per bank per UTC day (`daily_use`). Per instance, in memory, on purpose: the per-minute rate limits (`server/limits.ts` and `sathiApi.ts`, including a ceiling of 1200 paid calls a minute for the instance), the caches of understood requests, spoken audio and translations (`server/cache.ts`; only a hash of the request is the key; lines with digits, secrets or the customer's name are not kept), the circuit breaker that stops calling a service for 5 minutes after 401/402/403 or for 30 s after five failures in a row, and the cap of four password hashes at once. Bank rows, packs and settings are served from memory for up to 45 s, so a change or disconnect made on another instance applies within that time (at once on the instance that made it). The daily cap is reserved from the database in blocks of 10 and can never be exceeded; a part-used block is lost if the instance stops. The first admin is made from `ADMIN_EMAIL`/`ADMIN_PASSWORD` by a single `INSERT ... WHERE NOT EXISTS`, so every cold start may try it. Per-address limits use, on Vercel, the address header Vercel itself writes; behind your own proxy (`TRUST_PROXY=1`) the last `X-Forwarded-For` value; otherwise the socket address; so a header the client sends never picks the address. IPv6 is counted per /64. Static files are not rate limited in code: the voice model and runtime are cached for a week and `sathi.js` for 5 minutes (CDN). The Docker image does not carry `node_modules`, so it only supports the file database.

Sarvam shapes used (docs.sarvam.ai, read 2026-12-07): speech to text `POST /speech-to-text`, header `api-subscription-key`, multipart `file`, `model` `saaras:v4`, `language_code` `hi-IN` or `en-IN`; text to speech `POST /text-to-speech`, JSON `text` (up to 2500 characters), `language_code`, `model` `bulbul:v3`, `speaker` `shubh`, `output_audio_codec` `mp3`, answers base64 `audios`. Check them again before changing a field.

## 5. Scalability and future considerations

None of this is built in Round 2.

- **Distribution:** one `<script>` tag for web, later an Android SDK. Isolate styles with Shadow DOM.
- **Many lenders:** one journey pack per lender, versioned and validated.
- **Languages:** add text to the pack and test speech per language before claiming it.
- **Latency:** stream speech and replies; cache audio for fixed lines such as the OTP warning.
- **Cost:** prompt-cache the journey pack; keep replies to two sentences.
- **Hosting:** stateless server, so it can scale horizontally; offer India-hosted or on-premise.
- **Compliance:** DPDP Act, UIDAI and RBI digital lending rules need review before any real data.
- **Analytics:** anonymous step-level drop-off, with consent.
