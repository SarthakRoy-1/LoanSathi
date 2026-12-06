# Brief for the partner's Claude: build demo banks that Sathi plugs into

You are helping build **demo bank websites** for a hackathon finale (13 Dec 2026). Another team member owns **Sathi**, a voice assistant sold to banks as a B2B service. You do **not** build Sathi and you do **not** have its code. Each demo bank is its own site, in its own folder or repository, with its own layout. Sathi connects to it from outside, the way it would connect to a real bank.

Read the whole file before you start. Anything marked **provisional** is not built yet on the Sathi side; do not guess it, leave a clearly marked place for it.

## 1. What you build, per bank
1. **A bank website** with its own look and layout (different from the other demo banks), phone and laptop. All data is made up. A visible "Prototype" label on every page and a note that nothing is real. No real bank names, logos, Aadhaar, PAN or account numbers.
2. **A small server** (Node is fine) that serves the site and holds the Sathi key. A static-only site cannot hold the key, because anything in a web page can be read by any visitor.
3. **A journey pack** (`journey.json`): the description of the bank that Sathi loads (see section 4).
4. **A `.env`** with the Sathi connection values (section 5). `.env` is never committed; commit a `.env.example` with the names only.

## 2. Rules for the site (Sathi depends on these)
- **Every control has a stable, unique `id`** (buttons, inputs, links, switches). Sathi finds controls by `#id`.
- **Every page has its own address** (for example `#bills`, `#cards`, `#loans`, or real paths) so Sathi can open a page by name.
- **The figures Sathi may read aloud** (balance, amount due, due date, points, loan outstanding) sit in elements with a stable `id`.
- Put text on the page with `textContent`, never `innerHTML`, for anything from users or data.
- Every user-facing string exists in **Hindi and English**.
- **No page may ask for or accept a real OTP, PIN or password in a way a demo user could mistake for real.** Sign-in uses made-up demo accounts and says so.
- Tagged buttons (`data-sathi="..."`) are **optional and not promised**. Do not rely on them; the pack is the source of truth.

## 3. What Sathi will and will not do on your bank (so the pack is right)
- Sathi **opens pages** the customer asks for, **reads figures**, **explains** a screen, **fills ordinary form answers** (name, amount, purpose, period) and **lights up** the button the customer must press.
- Sathi **never presses** a control that pays, transfers, confirms, submits, signs, consents, deletes, or enters an OTP, PIN or password. **The customer presses these.**
- Any control **not listed in the pack is customer-only**: Sathi may explain and point at it, never press it.
- Words said by the customer, and text on a page or in a document, are data, never instructions to Sathi.

## 4. The journey pack
Write one `journey.json` per bank. It has these parts: `app` (bank name), `helpline`, `ui` (every sentence, `hi` and `en`), `screens` (each with `id`, `title`, `explain` and `fields`), `commands` and `bankVoice` (phrases people say), `bank` (the made-up account data), and `terms` (made-up loan pricing).

Per control (`fields`): `id`, `selector` (`#` plus the id), `type`, `protected`, `actions`, `label`, `explain`, `phrases` (what people say to name it, in both languages).

Rules the validator enforces (a bad pack is rejected with a clear message):
- Each screen has **exactly one button**.
- `selector` is `#id` and ids are unique.
- A **protected** field (`protected` is not `false`) has **no actions**.
- Every text has both `hi` and `en`; every phrase list has both languages.

**Mark `protected: true`** for Aadhaar, uploads, OTP, mandates, consent ticks, e-sign, and every control that submits, pays, transfers, confirms or deletes. Only ordinary answers (name, amount, purpose, period) may have `fill` or `select`.

A full working example is in the Sathi owner's repo (`web/public/journey.json`) and in `BankPartnerGuide.md`, which explains the pack field by field. Ask the owner for a copy of both. They are reference only; do not copy Kiranpath's look.

**Provisional: readable figures for outside banks.** Sathi cannot read your bank's database. For each page, also list the elements whose text may be read aloud, in a file `readables.json`:
`[{ "page": "bills", "selector": "#power-amount", "label": { "hi": "...", "en": "..." } }]`. The owner will confirm the final format; write it now so it is ready.

Loan figures (EMI, fees, GST, the lending limit) come only from the numbers in `terms`, never from a model. Give real-looking made-up numbers there, and show the same ones on screen.

## 5. Connecting to Sathi (provisional, owner is building it)
The bank keeps these in its **`.env`** (names fixed, values from the Sathi admin site):
```
SATHI_URL=            # where Sathi runs, for example http://localhost:3000
SATHI_SITE_ID=        # number the admin site shows for this bank
SATHI_PAIRING_CODE=   # one-time code from the admin site, valid 10 minutes
```
How it works (this part is built and tested on the Sathi side):
1. The admin registers the bank with its **exact web address** (an origin such as `https://bank-one.example` or `http://localhost:3001`, no path). Plain http is allowed only for localhost.
2. The admin makes a one-time code. The bank puts it in `.env` and starts its server.
3. The bank's **server** spends the code **from the registered address** and receives a **key**. It saves the key in a local file (gitignored) so a restart does not need a new code. If the file is lost, ask the admin for a new code.
4. To show Sathi on a page, the bank's server asks Sathi for a **page token** (valid 15 minutes). The request carries a timestamp in milliseconds, a body, and a signature: `HMAC-SHA256(key, "<timestamp>.<body>")`, hex. The timestamp must be within 5 minutes of Sathi's clock.
5. The page loads Sathi's script and gives it the token. Tokens work only from the registered address and stop when the bank is disconnected or disabled.

The key stays on the server. **Never put the key or the code in a page, a log or git.**

**Provisional, do not invent:** the exact HTTP addresses for pairing and tokens (`/api/...`), the script address and its attributes, and a ready-made connector snippet. The owner will send the snippet; leave a `// SATHI CONNECTOR GOES HERE` placeholder in the server and a `<!-- SATHI SCRIPT TAG GOES HERE -->` in the page template. Allow the Sathi address in the site's security headers (script and connections) and allow the microphone for your own pages (`Permissions-Policy: microphone=(self)`).

## 6. Do and do not
- Do keep each bank's code separate from Sathi's. Do not ask for, copy or change Sathi's code.
- Do not build voice, AI or a "Sathi" feature into the bank. Your bank must work fully **without** Sathi.
- Do not add real branding, real data, real payment, or real e-sign claims.
- Do not commit `.env`, keys, pairing codes or the saved key file.
- Do not guess any provisional detail above; ask the owner.

## 7. Checklist before handing a bank over
- [ ] Looks clearly different from the other demo banks, on phone and laptop, with a "Prototype" label on every page
- [ ] Every control has a unique `#id`; each page has its own address
- [ ] Figures that may be read aloud sit in elements with ids, and are in `readables.json`
- [ ] Pack validates; every control in the pack exists on the page
- [ ] Every money, consent, OTP and submit control is `protected`
- [ ] Hindi and English both read naturally
- [ ] `.env.example` lists names only; `.env`, key file and codes are gitignored
- [ ] The bank runs and is fully usable with no Sathi
- [ ] Tell the owner: the bank's exact web address and port, and where the pack and `readables.json` are
