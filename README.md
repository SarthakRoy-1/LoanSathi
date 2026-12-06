# Sathi: a voice helper that banks add to their own sites

Sathi is sold to banks (B2B). A bank pairs its site with Sathi once, and its customers can then ask Sathi, in Hindi or English, to open a page, read a figure or explain a step. Sathi never moves money, enters an OTP, PIN or password, ticks consent or e-signs: the customer presses those buttons.

Built for **India Runs on Voice** (Scaler × Wispr Flow). Every bank shown is made up. The demo banks live in their own repositories, apart from Sathi, the way a real bank's site would.

## Run it

```
docker compose up --build
```

Without Docker (Node 22.18 or newer): `npm ci`, `npm run build`, `npm start`.

Before the first start, copy `.env.example` to `.env` and set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12 characters or more). The first admin is made from these on start; no web page can make one. Then open http://localhost:3000 and sign in.

## What is built

| Part | What it does |
|---|---|
| Admin site (`/`) | Sign in; add a bank by name and exact web address; make a one-time pairing code (shown once, valid 10 minutes); upload the bank's journey pack (checked before it is kept); disconnect or disable a bank (a new code undoes a disable) |
| Bank API (`/api/sathi/`) | `pair`: the bank's server spends the code and gets a key. `token`: the bank's server signs a request with the key and gets a 15-minute page token. `pack`: a page with a token fetches its bank's pack |
| Voice engine (`web/src/sathi/`) | Understands hesitant speech, Indian number words and yes/no, and answers from the pack. The safety gate (`guard.ts`, `confirm.ts`) decides what Sathi may do |

How a bank connects is written for bank developers in `PartnerBrief.md`.

## Not built yet

- The script a bank page loads to show Sathi (`sathi.js`). Until then the voice engine runs in tests only.
- Speech and language model through Sarvam and OpenRouter (keys go in `.env`, server side only).
- Admin settings, activity log, and adding or removing admins after the first.

## Safety

- The key a bank gets lives only on the bank's server. Only a hash of a pairing code is kept, and no key is stored: keys are worked out from a secret in Sathi's database.
- A page token works only from the bank's registered address, and stops when the bank is disconnected or disabled.
- Admin passwords are kept as salted scrypt hashes. The sign-in cookie cannot be read by the page, is sent only to Sathi's own site, and ends after 15 idle minutes. Five wrong passwords lock that email for 15 minutes.
- A pack cannot unlock what Sathi must never do: OTP, PIN, password, consent, mandate, e-sign and money buttons stay the customer's own, whatever the pack says.

## Tests

`npm test` covers pairing, page tokens, the bank and admin APIs, the safety gate, yes/no words, numbers and form filling in both languages.
