# Sathi: a voice helper that banks add to their own sites

Sathi is sold to banks (B2B). A bank pairs its site with Sathi once, and its customers can then ask Sathi, in Hindi or English, to open a page, read a figure or explain a step. Sathi never moves money, enters an OTP, PIN or password, ticks consent or e-signs: the customer presses those buttons.

Built for **India Runs on Voice** (Scaler × Wispr Flow). Every bank shown is made up. The demo banks live in their own repositories, apart from Sathi, the way a real bank's site would.

## Run it

```
docker compose up --build
```

Without Docker (Node 22.18 or newer): `npm ci`, `npm run build`, `npm start`.

Before the first start, copy `.env.example` to `.env` and set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12 characters or more). The first admin is made from these on start; no web page can make one. Then open http://localhost:3000 and sign in.

**Its public address.** Set `SATHI_PUBLIC_URL` (for example `https://sathi.example`) to the address bank pages will load Sathi from. It must be https (http only for localhost) and Sathi refuses to start if it is not. The admin site shows it in each bank's "Connect steps", and `https://sathi.example/sathi.js` is the script a bank page loads. Left empty it is `http://localhost:PORT`. Behind a proxy or host that ends TLS, keep `HOST=0.0.0.0` and let the proxy forward to Sathi's port; Sathi itself speaks plain http.

## Deploy on Vercel

Vercel serves `dist/` (the admin site and `sathi.js`) and one function, `api/index.ts`, for every `/api/*` request (`vercel.json`). Vercel has no persistent files, so the database is Turso: the owner creates the Turso database and an auth token (Sathi never does this) and sets these in the Vercel project's environment variables (names only here, values never in the repo):

- `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`: the database address (`libsql://...`) and its token.
- `SATHI_PUBLIC_URL`: the https address of the Vercel deployment, as bank pages will load `/sathi.js` from it.
- `TRUST_PROXY` is not needed on Vercel (the address Vercel writes is used when the `VERCEL` system variable is present, which is Vercel's default).
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12+ characters): the first admin, made on the first request when none exists.
- Optional keyed mode: `SARVAM_API_KEY`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, and `SATHI_DAILY_CAP`.

Tables are made on first use. Locally, `npm start` and `docker compose up` still need no keys and use a file database.

## What is built

| Part | What it does |
|---|---|
| Public page (`/about`) | What Sathi is, as plain HTML for visitors and search engines. Canonical address, share card, sitemap and structured data are made at build time from `SATHI_PUBLIC_URL`; the admin site is not indexed |
| Admin site (`/`) | Sign in; add a bank by name and exact web address; make a one-time pairing code (shown once, valid 10 minutes); upload the bank's journey pack (checked before it is kept); disconnect or disable a bank (a new code undoes a disable); per bank: the connection steps to give its developer, and settings (voice on or off, first language, helpline, name, which corner the round button sits in, how far it is lifted, a switch to let visitors drag the button anywhere (off by default; it stays where they put it, kept in their own browser), and two switches, "better voice (Sarvam)" and "AI understanding (OpenRouter)", both off by default). Also: whether the Sarvam and OpenRouter keys are set (never their values), adding and removing admins, changing your own password, and the last 100 actions |
| Bank API (`/api/sathi/`) | `pair`: the bank's server spends the code and gets a key. `token`: the bank's server signs a request with the key and gets a 15-minute page token. `pack`: a page with a token fetches its bank's pack and settings. Keyed mode, for a page with a token from the bank's own address, only when the bank turned it on and the server has the key: `stt` (a short recording in, text out), `tts` (a sentence in, audio out), `understand` (a request in, one of the pack's own ids out) |
| `sathi.js` (`/sathi.js`) | The one script a bank page loads: `<script src="https://SATHI/sathi.js" data-token="PAGE_TOKEN" defer></script>` (optional `data-token-url` for token refresh). It shows Sathi inside a Shadow DOM. Sathi opens the pack's pages, reads its figures aloud and lights up its buttons. It never clicks or presses anything, and writes into a box only while filling a form the customer asked for (below). It stops listening on password and OTP boxes. With no keys: browser speech and typed questions. A figure asked for ("how much do I owe on the card") is read, not opened as a page |
| Voice engine (`web/src/sathi/`, `web/src/embed/`) | Browser speech, hesitant-speech clean-up, Indian number words, yes/no, and matching what was said against the pack's `site` section. `guard.ts` and `confirm.ts` still gate the loan-form conversation (`session.ts`), which `sathi.js` does not use; `sathi.js` has its own, smaller form flow (`forms.ts`, `fill.ts`) |
| Keyed mode (`server/keyed.ts`) | Sarvam for speech to text and text to speech, OpenRouter (model from `OPENROUTER_MODEL`) to choose which of the pack's own pages, figures, buttons or forms a request means. Keys come only from `.env`, stay on the server and are never logged. 8 second limit on every call, per-address and per-bank rate limits, audio up to 1 MB. With no key the page uses browser speech and phrase matching; a failed model call falls back to phrase matching and says so |
| Forms ("do it for me") | A pack's `site.forms` lists boxes (text, number or select) of a form. Sathi asks each in turn, fills it as it is answered, reads everything back with each box lit, and on a clear yes leaves it filled and lights the submit button. It never presses it. Cancel puts every box back. Closing the card keeps the form where it was, and reopening carries on. Password, one-time code, card number, file, tick and hidden boxes are refused by `fill.ts` itself, and a pack that lists one is rejected |

## Also built

| Part | What it does |
|---|---|
| Walkthrough | Shown once to a new customer: Sathi speaks and points an arrow at its own buttons and the bank's menu |
| Voice recognition | Optional. Five sentences, at most two named voices, kept only in that browser (WeSpeaker model, CC BY 4.0). A recognised voice is greeted by its name; two clear mismatches make the bank ask for the MPIN or password again. It is an extra check, not a login |
| Understanding by meaning | With AI on, every request that is not an exact name or command goes to the model, which picks one of the pack's own ids (Claude Haiku 5.5 through OpenRouter) |
| Questions about the bank | Answered in the customer's language from the facts in the bank's own pack only; an answer with a figure the facts do not hold is thrown away, and Sathi says it does not know |
| Spoken helpers | Repeat, slower, stop, wait, go back, start again, switch language, help |
| Guided and filled forms | On a page with a form Sathi asks "guide you, or fill it?", follows the customer's own typing, carries on after each button, and says when the job is done |
| Chat history | The last 60 lines, kept in the customer's browser across visits, shown only to them. They can delete it |
| Safety on screen | The microphone closes while a password box has the cursor or an on-screen PIN pad is up |
| Load and cost | Rate limits on every `/api/*` route, a daily cap per bank (`SATHI_DAILY_CAP`), answer and voice caches, and a rest period when a paid service refuses |

## Limits

- A bank that uses the Sarvam voice never falls back to the browser's voice: if Sarvam fails or the daily cap is used up, answers are shown in words.
- Voice recognition limits are tuned only on computer voices. Real people, phones and recorded playback are not tested.
- Barge-in by talking is off on iPhone and iPad; tap the mic instead.
- Per-minute rate limits are counted per server instance; only the daily cap is shared.
- The older loan-form conversation (`session.ts`) is not used by `sathi.js`.

**The journey pack stays current by itself.** When a bank page asks for its pack, Sathi reads `/journey.json` from the bank's registered address (at most every 5 minutes) and keeps it if it passes the same checks as an upload. So a bank that serves that file is the source of truth, and an upload that differs from it is replaced.

How a bank connects is written for bank developers in `PartnerBrief.md`; what has been done is listed in `DONE.md`.

## Safety

- The key a bank gets lives only on the bank's server. Only a hash of a pairing code is kept, and no key is stored: keys are worked out from a secret in Sathi's database.
- A page token works only from the bank's registered address, and stops when the bank is disconnected or disabled.
- Admin passwords are kept as salted scrypt hashes. The sign-in cookie cannot be read by the page, is sent only to Sathi's own site, and ends after 15 idle minutes. Five wrong passwords from one address lock that address out of that email for 15 minutes.
- On a bank's page Sathi can only open a page of the pack's own site, read the text of a listed element, draw a box over it, and, when the customer asks it to fill a form, put spoken answers into that form's listed boxes. The script has no click or submit code, and a test fails if one is added; a test also keeps every write in one small file (`fill.ts`) that refuses secret boxes by itself. The words a customer says, and the page's text, are data: the language model may only choose among the pack's own ids, the server checks the choice against the pack, and figures are always read from the page, never written by a model. Words that name a password, OTP or PIN are never sent to Sarvam's or OpenRouter's servers as text, and when Sarvam is on the card says plainly that the voice goes to a third party. Its look is in a Shadow DOM; it needs no inline styles, so a bank's `style-src` need not change.
- A pack cannot unlock what Sathi must never do: OTP, PIN, password, consent, mandate, e-sign and money buttons stay the customer's own, whatever the pack says.

## Tests

`npm test` covers pairing, page tokens, the bank and admin APIs, the safety gate, yes/no words, numbers and form filling in both languages.
