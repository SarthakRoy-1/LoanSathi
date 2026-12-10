# Brief for the partner's Claude: build demo banks that Sathi plugs into

You are helping build **demo bank websites** for a hackathon finale (13 Dec 2026). Another team member owns **Sathi**, a voice assistant sold to banks as a B2B service. You do **not** build Sathi and you do **not** have its code. Each demo bank is its own site, in its own folder or repository, with its own layout. Sathi connects to it from outside, the way it would connect to a real bank.

Read the whole file before you start. Everything here is built and tested on the Sathi side.

## 1. What you build, per bank
1. **A bank website** with its own look and layout (different from the other demo banks), phone and laptop. All data is made up. A visible "Prototype" label on every page and a note that nothing is real. No real bank names, logos, Aadhaar, PAN or account numbers.
2. **A small server** (Node is fine) that serves the site and holds the Sathi key. A static-only site cannot hold the key, because anything in a web page can be read by any visitor.
3. **A journey pack** (`journey.json`): the description of the bank that Sathi loads, including its `site` section (see section 4).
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
- Sathi **opens pages** the customer asks for, **reads figures**, **explains** a screen, **fills ordinary form answers** (name, amount, purpose, period) in a form the pack lists, when the customer asks it to ("do it for me"), and **lights up** the button the customer must press.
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

A full working example is in the Sathi owner's repo (`tests/fixtures/journey.json`) and in `BankPartnerGuide.md`, which explains the pack field by field. Ask the owner for a copy of both. They are reference only; do not copy Kiranpath's look.

**Readable figures, pages and buttons: the `site` section.** Sathi cannot read your bank's database, so the pack says what is on your pages. Add one `site` section to `journey.json` (it replaces the proposed `readables.json`):
```json
"site": {
  "pages": [
    { "id": "bills", "path": "/#bills", "title": { "hi": "बिल", "en": "Bills" },
      "phrases": { "hi": ["बिल"], "en": ["bills", "my bills"] } }
  ],
  "readables": [
    { "page": "bills", "selector": "#power-due", "label": { "hi": "बिजली का बिल", "en": "Electricity bill" },
      "phrases": { "hi": ["बिजली"], "en": ["power bill"] } }
  ],
  "buttons": [
    { "page": "bills", "selector": "#pay-power", "label": { "hi": "बिजली बिल भरें", "en": "Pay electricity bill" } }
  ],
  "protect": ["#otp"]
}
```
- A **page** has an `id`, a `path` and a `title` and `phrases` in both languages. `path` is a hash on the page that is open (`"#bills"`), a path on your own site (`"/cards"`), or both (`"/#bills"`). **Never another site**: the validator refuses it, and Sathi checks again before it moves.
- A **readable** is a figure Sathi may read aloud. Sathi opens its `page` and reads the **text** of the element. `selector` is `#` plus a stable id, nothing else (no classes, no `a, b`).
- A **button** is something Sathi may **light up and point at**. Sathi never presses it, whatever it is. A control not listed here is customer-only too.
- `label` is both the name shown and, with `phrases`, what people say to ask for it. `phrases` on readables and buttons is optional; give more words people really use.
- `protect` lists extra boxes (an OTP box, a PIN box) where Sathi stops listening. Password boxes and `autocomplete="one-time-code"` boxes are always protected.
- The page must be showing when Sathi looks: Sathi waits up to 2 seconds for the element to appear after it opens the page.
- A pack that has a `site` section needs only `bankVoice.secret` from the `bankVoice` list. It also needs these `ui` texts (the sample pack has them all): `sathiName`, `sathiOpen`, `sathiClose`, `mic`, `typeLabel`, `send`, `privacy`, `heard`, `ready`, `listening`, `speaking`, `paused`, `micDenied`, `micUnavailable`, `tapMic`, `noMatch`, `noVoice`, `didNotHear`, `helpline`, `greeting`, `bvHint`, `bvYourPress`, `bvSecret`, `otpWarning`, `language`, `youTap`, `siteOpen` (uses `{page}`), `siteRead` (uses `{label}` and `{value}`), `siteMissing`.

**Forms Sathi may fill: `site.forms`.** Add this to the `site` section for a form that a customer may ask Sathi to fill ("do it for me", "fill the payment form"):
```json
"forms": [{
  "id": "pay", "page": "pay",
  "label": { "hi": "भुगतान फ़ॉर्म", "en": "Payment form" },
  "phrases": { "hi": ["भुगतान फ़ॉर्म"], "en": ["payment form"] },
  "fields": [
    { "selector": "#payee", "label": { "hi": "नाम", "en": "Name" }, "type": "text", "required": true },
    { "selector": "#amount", "label": { "hi": "रकम", "en": "Amount" }, "type": "number", "required": true },
    { "selector": "#purpose", "label": { "hi": "मकसद", "en": "Purpose" }, "type": "select",
      "options": [{ "value": "rent", "label": { "hi": "किराया", "en": "Rent" } }, { "value": "power", "label": { "hi": "बिजली", "en": "Electricity" } }] }
  ],
  "submit": "#pay-submit"
}]
```
- `page` is one of the `site.pages` ids; the form must be showing on it. `label` and `phrases` are optional; without them "do it for me" on that page still starts it. Up to 10 forms, 1 to 20 boxes each. A box is `text`, `number` or `select` (a select lists its `options`, `value` being the `<option value>`). `required` boxes are not skipped. `phrases` on a box are other words for it, used when the customer says which one to change.
- **What Sathi does:** asks each box in turn, types the answer in the way a person would (the box gets `input` and `change` events, so your own code and any framework sees it), lights the box, then reads every answer back with its box lit. A clear yes leaves the form filled and **lights the submit button**; **Sathi never presses it**. Cancel, or closing Sathi, puts every box back as it was. Unclear answers and silence count as no.
- **What it will not do:** a box that is a password, `autocomplete="one-time-code"` or a card field (`cc-*`), a file, tick or radio, hidden, read-only or disabled, or is listed in `protect`, is never written to, even if the pack lists it; the validator also rejects a pack that lists one, or any id that names a password, OTP, PIN, CVV, Aadhaar, PAN, consent, e-sign or mandate. Give every box and the submit button a stable `id`. Do not list a box whose answer you would not want typed by voice.
- Words that sound like a secret ("my OTP is ...") are never written into a box.

Loan figures (EMI, fees, GST, the lending limit) come only from the numbers in `terms`, never from a model. Give real-looking made-up numbers there, and show the same ones on screen. The older loan-form conversation of Sathi's own demo is not part of `sathi.js`: on your site Sathi helps with pages, figures and buttons, and fills the forms listed in `site.forms`.

## 5. Connecting to Sathi
The bank keeps these in its **`.env`** (names fixed, values from the Sathi admin site, which also shows them for your bank under "Connect steps"):
```
SATHI_URL=            # Sathi's public address, for example https://sathi.example (http://localhost:3000 on a laptop)
SATHI_SITE_ID=        # number the admin site shows for this bank
SATHI_PAIRING_CODE=   # one-time code from the admin site, valid 10 minutes
```
How it works:
1. The admin registers the bank with its **exact web address** (an origin such as `https://bank-one.example` or `http://localhost:3001`, no path). Plain http is allowed only for localhost.
2. The admin makes a one-time code. The bank puts it in `.env` and starts its server.
3. The bank's **server** spends the code **from the registered address** and receives a **key**. It saves the key in a local file (gitignored) so a restart does not need a new code. If the file is lost, ask the admin for a new code.
4. For each page that shows Sathi, the bank's server asks Sathi for a **page token** (valid 15 minutes) and puts it in the page.
5. The page loads `sathi.js` from Sathi. Tokens work only from the registered address and stop when the bank is disconnected or disabled.

The key stays on the server. **Never put the key or the code in a page, a log or git.**

**The two calls** (both `POST`, JSON, up to 2 KB):
- `POST {SATHI_URL}/api/sathi/pair` with `{ "code": "...", "origin": "https://bank-one.example" }` gives `{ "siteId": 1, "key": "..." }`. A wrong code, an expired code or a wrong origin all give 400. Too many tries gives 429.
- `POST {SATHI_URL}/api/sathi/token` with `{ "siteId": 1, "stamp": "<ms since 1970>", "body": "{}", "signature": "<hex>" }` gives `{ "token": "...", "expires": <ms> }`. `signature` is the hex of `HMAC-SHA256(key, stamp + "." + body)`. `stamp` must be within 5 minutes of Sathi's clock. A wrong signature gives 401.

**The connector** (Node 22, no packages). Save as `sathi.js` in your server, call `await pairIfNeeded()` once at start, and `await pageToken()` for each page:
```js
import { createHmac } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const { SATHI_URL, SATHI_SITE_ID, SATHI_PAIRING_CODE } = process.env
const ORIGIN = 'https://bank-one.example' // exactly the address the admin registered
const KEY_FILE = '.sathi-key'             // add this name to .gitignore
let key = existsSync(KEY_FILE) ? readFileSync(KEY_FILE, 'utf8').trim() : ''
const post = (path, body) => fetch(`${SATHI_URL}/api/sathi/${path}`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
})

export async function pairIfNeeded() {
  if (key || !SATHI_PAIRING_CODE) return
  const response = await post('pair', { code: SATHI_PAIRING_CODE, origin: ORIGIN })
  if (!response.ok) throw new Error(`Sathi pairing failed (${response.status}); ask the admin for a new code`)
  key = (await response.json()).key
  writeFileSync(KEY_FILE, key, { mode: 0o600 })
}

export async function pageToken() {
  if (!key) return '' // not paired: the page simply has no Sathi
  const stamp = String(Date.now())
  const body = '{}'
  const signature = createHmac('sha256', key).update(`${stamp}.${body}`).digest('hex')
  const response = await post('token', { siteId: Number(SATHI_SITE_ID), stamp, body, signature })
  return response.ok ? (await response.json()).token : ''
}
```
If Sathi is down `pageToken()` fails: catch it and send the page without the script tag. The bank must work without Sathi.

**The script tag**, in every page that should show Sathi, with the token your server just got:
```html
<script src="https://sathi.example/sathi.js" data-token="PAGE_TOKEN" defer></script>
```
- Use the plain tag above: no `type="module"`, no `async`. Put your server's token in `data-token`; do not build it in the browser.
- The script takes Sathi's address from its own `src`, so nothing else needs configuring. It shows a round "Sathi" button at the bottom right (or bottom left, lifted, as the admin chooses). Its look is kept inside a Shadow DOM, so your CSS cannot change it and it cannot change yours.
- If the token is missing, wrong or expired, or Sathi cannot be reached, nothing is shown and one line goes to the browser console. Your page is not affected.
- A token lasts 15 minutes. To keep a page that stays open longer on better voice and AI, add `data-token-url="/path"`: a URL on **your own site** (it must resolve to the page's own address; any other is refused and ignored) that returns JSON `{ "token": "..." }` for a signed-in customer, by calling `pageToken()` above. About 13 minutes after load, or once after a 401 from Sathi, `sathi.js` fetches it (same-origin, with your cookies) and uses the new token for later calls. Without the attribute nothing changes: after 15 minutes the page falls back to browser speech and its own matching, and keeps working.

**Security headers on your pages** (replace `https://sathi.example` with Sathi's address):
- `Content-Security-Policy`: add Sathi's address to `script-src` (to load the script) and to `connect-src` (for the pack request). Nothing else is needed: Sathi adds its look without inline styles, and loads no images, fonts or frames.
  Example: `script-src 'self' https://sathi.example; connect-src 'self' https://sathi.example`
  If the admin turns on "better voice" for your bank, Sathi plays its spoken replies from audio it fetches and plays from a `blob:` address, so also allow `media-src blob:` (for example `media-src 'self' blob:`). Without it Sathi quietly falls back to the browser's own voice and shows "Using basic voice". Recording needs no extra CSP line.
- `Permissions-Policy: microphone=(self)` so Sathi can listen. With the keyless setting the browser's own speech service does the listening and may send audio to its maker (Google, in Chrome); with "better voice" on, a short recording goes through Sathi's server to Sarvam, and with "AI understanding" on, the words (never text that names a password, OTP or PIN) go to OpenRouter; the card tells the customer which applies. Both are off unless the admin turns them on for your bank and Sathi's server has the key. If you do not allow the microphone, customers can still type.
- Sathi sends no cookies and sets none on your site. It keeps one short note in `sessionStorage` while it moves to another of your pages, naming only the page or figure to show next.

**What Sathi does on your pages, in code, whatever the pack says:** it opens the pages the pack lists, reads the text of the listed figures, and lights up listed buttons with a box and "You tap this". It never clicks anything, writes only into the boxes of a form listed in `site.forms` while the customer is having it filled (never a secret box), never presses submit, and stops listening whenever a password or OTP box has focus. Settings the admin chooses for your bank (voice on or off, first language, helpline, name, which bottom corner the round button sits in, how far in pixels (0 to 200) it is lifted so it clears your bottom navigation, whether visitors may drag the button (its place is then kept in their browser's local storage as two numbers), better voice, AI understanding) reach the page with the pack.

### What a bank's page can offer Sathi (all optional)

| Hook | What it does |
|---|---|
| `window.sathiVerify = () => { ...; return true }` | Sathi did not recognise the voice: the bank signs out and asks for the MPIN or password on its own screen |
| `window.sathi.forget()` | Call it on sign-out, idle sign-out and session expiry; Sathi clears its chat history |
| `data-sathi-secret` | On an on-screen PIN or code pad: Sathi closes the microphone while it is showing |
| `data-sathi-done="done"`, `"waiting"` or `"failed"` | On the message that ends a job: Sathi says the result back |
| `data-name`, `data-user` on the script tag | The signed-in customer, for greeting and per-customer storage |
| `data-sathi-tour` | Marks a part of the page for the walkthrough |

## 6. Do and do not
- Do keep each bank's code separate from Sathi's. Do not ask for, copy or change Sathi's code.
- Do not build voice, AI or a "Sathi" feature into the bank. Your bank must work fully **without** Sathi.
- Do not add real branding, real data, real payment, or real e-sign claims.
- Do not commit `.env`, keys, pairing codes or the saved key file.
- Do not guess anything this file does not say; ask the owner.

## 7. Checklist before handing a bank over
- [ ] Looks clearly different from the other demo banks, on phone and laptop, with a "Prototype" label on every page
- [ ] Every control has a unique `#id`; each page has its own address
- [ ] Figures that may be read aloud sit in elements with ids, and are in the pack's `site.readables`
- [ ] Pack validates; every control in the pack exists on the page
- [ ] Every money, consent, OTP and submit control is `protected`
- [ ] Hindi and English both read naturally
- [ ] `.env.example` lists names only; `.env`, key file and codes are gitignored
- [ ] The bank runs and is fully usable with no Sathi
- [ ] Every form listed in `site.forms` exists on its page with stable ids, and its submit button is a customer-only control
- [ ] The server sends the CSP (with `media-src blob:`) and `Permissions-Policy` lines from section 5, and the page works with Sathi's script blocked
- [ ] Tell the owner: the bank's exact web address and port, and where the pack is
