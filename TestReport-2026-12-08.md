# Test report: Sathi and Kiranpath Bank, 2026-12-08

Everything ran against the **current local code**. That includes the fixes made earlier today, which are not committed or pushed. Sathi ran on localhost:3000 and Kiranpath on localhost:3001. The two live sites got read-only checks only.

Severity:

| Level | Meaning |
|---|---|
| **High** | Breaks a main flow, or can make a customer act on a wrong figure. Fix before the finale. |
| **Medium** | Clearly hurts the experience, or is a risk a judge could hit. |
| **Low** | Small polish, copy, or edge case. |

## 1. Summary

| | Count |
|---|---|
| Automated unit tests | Sathi 580/580 pass, Kiranpath 168/168 pass; both type-check and build |
| Scripted API checks (Sathi 115, Kiranpath 102, paid voice routes 37) | 254 |
| Browser checks (admin site, all 19 bank pages, the loan application, money flows, Sathi typed and voice) | about 160 |
| **Issues found** | **56**: 4 High, 20 Medium, 32 Low |
| Paid voice/AI calls used today (UTC day, includes earlier testing) | 156 counted by Sathi's daily meter |

The four High issues:

1. **"Apply now" on Loans and charges really does go to Home.** Today's earlier fix only changed which button Sathi lights. The button itself is a plain `#` link (K-01).
2. **After a few minutes Sathi quietly drops to "basic voice".** Kannada, Tamil and the other translated languages then stop until the page is reloaded. Expired page tokens are never renewed. This is live in production too (S-01).
3. **A decimal point typed in a money box is silently dropped.** ₹100.50 becomes ₹10,050 on Send money; ₹1000.50 becomes ₹1,00,050 on the loan form (K-02).
4. **On a phone, the button Sathi lights is off-screen behind Sathi's own panel**, while it says "press the button yourself" (S-02).

## 2. Every issue found

### 2a. High

| ID | Product | Area | What I did | What happened | What should happen | Effect on the user | Where |
|---|---|---|---|---|---|---|---|
| K-01 | Kiranpath | Loans page | Opened **Loans and charges** and pressed **Apply now** | Lands on **Home**, scrolled to the top; the customer must find and press **Start** again. The **Start** link on **My loans** (when there are no loans) does the same | Apply now starts the application (step 1, Sample Aadhaar) | This is the bug you reported. Feels broken; judges will press it | `Kiranpath Bank/web/src/bankLoans.ts:26` and `:99` (`href: '#'`) |
| S-01 | Sathi + Kiranpath | Page token | Left the bank page open about 5 to 14 minutes, then asked Sathi something | Every Sathi call fails with "Failed to fetch". The panel says **Using basic voice**: no Sarvam voice, no AI understanding, no translation. Measured: the token had expired 37 s earlier | Sathi gets a new token and carries on | Non-Hindi/English languages stop working mid-session. Probably part of "many languages not speaking" | Three causes together: (1) Sathi's 401 answer has no CORS header, so the browser hides the 401 and the widget's "refresh after a 401" never runs (`server/sathiApi.ts`, `cors()` is empty when the token is bad; also seen on the live server). (2) Kiranpath's server re-uses a cached token until 1 minute before it expires and gives it to new pages (`sathiConnector.ts`, `MARGIN_MS`). (3) The widget renews 13 minutes after page load, not before the token's own expiry (`web/src/embed/token.ts`) |
| K-02 | Kiranpath | Money boxes | Typed `100.50` in **Send money → Amount** and pressed **Review**; typed `1000.50` in **Loan amount** | The dot is stripped: the confirm screen shows **₹10,050**. The loan box becomes **100050** | Refuse decimals with a clear message, or keep the value as typed | Money 100 times larger than meant. The confirm screen shows it, but tired or new users may press Confirm | Kiranpath's digit-only input filter (`bankMoney.ts` amountInput and the loan form's number handling) |
| S-02 | Sathi | Phone layout | 375×812 screen, Loans page, typed "apply now" | Sathi lights **Apply now** and says "Press the button yourself", but the button is at y=816, below the screen and behind the open panel (panel covers y 519–812) | Scroll the lit element into view above the panel, or shrink the panel | Phone users see nothing lit | `web/src/embed/panel.ts` light()/ring placement |

### 2b. Medium

| ID | Product | Area | What I did | What happened | What should happen | Effect on the user | Where |
|---|---|---|---|---|---|---|---|
| S-03 | Sathi | Speed | Spoke a Kannada question (fake mic) | **About 6.3 s** from the end of speech to Sathi starting to answer: 1.2 s silence wait, speech-to-text 0.37 s, understanding 2.9 s, translation 0.7 s, voice 1.0 s. Understanding alone took 1.3 to 5.2 s across 30+ calls | Under 3 s | People think it did not hear and speak again (which then cuts Sathi off) | Mostly the OpenRouter model (minimax-m4); see section 3 |
| S-04 | Sathi | Noise | Fed steady loud noise (like a fan near the mic, no speech) | Counted as speech: records the full 12 s, sends it to paid speech-to-text, says "I didn't hear you", repeats up to 4 times | Learn the noise as background before deciding someone spoke | 12 s waits and wasted paid calls in noisy places | `web/src/embed/cloud.ts` `listener()`: the floor starts at 0.01 and climbs slowly |
| S-05 | Sathi | Talking over Sathi | Spoke while Sathi was greeting | Sathi stopped about 0.9 s after the speech began (good). But recording only starts after that, so the first ~0.9 s is never heard. A short request ("balance") was lost entirely: "I did not catch that" | Keep the barge-in audio and use it as the start of the recording | Interrupting often fails for short requests | `cloud.ts` `watchBargeIn()` and `record()` use separate streams |
| S-06 | Sathi | Language | Switched Kiranpath to **हिन्दी** in Settings, then opened Sathi | Kiranpath is in Hindi, but Sathi greets in English and all its notices are English | Start in the page's language (`<html lang>`) or let the bank pass it | Hindi users get an English greeting | No hand-off between `sathiVoice.ts`/page language and the widget |
| S-07 | Sathi | Not understood | Typed nonsense twice | Says "**Choose below** or call the helpline", but there is nothing below to choose | Show large choice buttons after the second miss (AGENTS.md error rule), or drop "Choose below" | Confusing, and breaks the project's own rule | `strings`/pack reply text and panel.ts |
| S-08 | Sathi | During the loan application | On the e-KYC step, typed "what is my balance" | The address changes to `#accounts` but the screen stays on e-KYC. Sathi says "I cannot see that on this page" | Answer from the pack or say "finish or leave the application first" | Odd mismatch; a reload then drops the half-filled application | Sathi `openPage` plus Kiranpath ignoring hash changes while `step > 0` |
| S-09 | Sathi | Fast repeats | Sent three requests 0.3 s apart | The page jumped Bills → Cards → Accounts within 1 s. Older replies still navigated | Only the newest request acts | Flicker; the customer loses their place | panel.ts turn guard does not cover the navigation |
| S-10 | Sathi | AI understanding | Typed the same short Kannada "ನನ್ನ ಬ್ಯಾಲೆನ್ಸ್ ಎಷ್ಟು" 5 times | 4 times balance was read correctly, once "I do not have the answer to that" | Same answer every time | Random failures in a live demo | Model non-determinism (temperature not pinned; no keyword fallback when the model says unknown) |
| S-11 | Sathi | Admin settings | Set "Name shown for Sathi" to **साथी** | Refused: "name: up to 30 letters, digits and spaces" | Accept it: it is all letters | Banks cannot name the helper in Hindi, Kannada, Tamil and so on (vowel signs are Unicode "marks", not "letters") | `server/tenants.ts` `PLAIN` needs `\p{M}` |
| S-12 | Sathi on Kiranpath | Phone layout | 375 px screen, Sathi closed | The round Sathi button sits on Kiranpath's **Reach us** tab; tapping Reach us opens Sathi | Lift the button above the nav bar (admin "Button lift"), or Kiranpath adds bottom padding | Reach us cannot be tapped on phones. **Local button lift was 0; check the live bank's value** | Bank settings `buttonOffset` |
| K-03 | Kiranpath | Hindi digits | Typed `१००` in Send money → Amount | Box empties; error "Enter a valid amount." (The loan form does accept Hindi digits) | Accept Devanagari digits, as the loan form does | Hindi-keyboard users cannot type an amount | Send money amount filter |
| K-04 | Kiranpath | Send money errors | Tried more than balance, more than ₹1,00,000, and 0 | All show the same "Enter a valid amount." | "Not enough balance", "₹1,00,000 at most per payment" and so on | User does not know what to fix | bankMoney.ts messages |
| K-05 | Kiranpath | Statement | Downloaded the statement CSV | No UTF-8 marker: Excel shows "â‚¹" instead of ₹ and garbles Hindi. Dates say "Today" | Add a BOM; write real dates | Garbled file in Excel | `account.ts` `statementCsv` |
| S-13 | Sathi | Pairing | Sent 10 wrong pairing codes in a minute | Pairing is blocked for **every bank** for a minute (the counter is service-wide) | Count per address/per bank | Anyone can stop any bank from pairing during a demo | `server/tenants.ts` `pair()` with `pair_tries` |
| S-14 | Sathi | Admin sign-in | 6 sign-ins at the same moment | Two got "Too many tries. Wait 15 minutes." though none had failed (the 4-at-once hashing cap reuses that message) | "Busy, try again" | Admins told to wait 15 minutes for nothing | `server/admin.ts` `login()` `hashing >= MOST_HASHING` |
| S-15 | Sathi | Admin Connect step | Read step 1's `.env` block | Shows SATHI_URL, SATHI_SITE_ID and SATHI_PAIRING_CODE, but not **PUBLIC_ORIGIN**. Kiranpath's connector then defaults to `http://localhost:3001` | Include `PUBLIC_ORIGIN=<bank address>` | A partner copying the block gets "pairing was refused (400)" | adminBank.ts Connect tab |
| S-16 | Sathi | Admin settings | Changed a switch, left the bank page without saving, came back | Change gone, no warning | Warn about unsaved changes | Admin thinks it saved | adminBank.ts |
| S-17 | Sathi | Admin password | Change password form | Only one "New password" box, no confirm or show-password; changing signs you out | Confirm box or show toggle | One typo locks the admin out (only another admin or the database can recover) | adminPeople.ts |
| S-18 | Sathi | Paid-call limits | 45 invalid requests with a real page token | Invalid requests also use up the 40/minute-per-address limit (and the 120/minute bank-wide one) | Count only requests that reach a paid service | Any signed-in visitor holds the bank-wide token and could exhaust the bank's voice quota. The real-bank ceiling is also low: 120/min bank-wide and 1000/day (≈250 voice turns a day) | `server/sathiApi.ts` `overLimit` before validation |
| K-06 | Kiranpath | Sign-in limits | 21 requests in a minute from one address | 429 for everyone on that address for a minute. Sign-up, sign-in **and sign-out** share 20/minute | Higher limit, or per account | On shared Wi-Fi or mobile carriers (many users, one address) judges can get "too many tries". The limit is also per server instance on Vercel | `server/bankApi.ts` `authTooFast` |

### 2c. Low

| ID | Product | Area | What happened | Suggestion |
|---|---|---|---|---|
| S-19 | Sathi | "What can you do" | The answer is 54 words, about 21 s of speech | Shorter answer plus "ask for more" |
| S-20 | Sathi | Languages | The ring label "You tap this" and "You said:" stay English in Kannada, Tamil, Urdu and other languages | Translate them with the reply |
| S-21 | Sathi | Screen readers | The panel's X button is announced as "Stop" but closes the panel | Label it "Close" (or "Stop and close") |
| S-22 | Sathi | Notes | The previous turn's note ("This device has no voice…") shows briefly at the start of the next reply | Clear the note when a new turn starts |
| S-23 | Sathi | Wording | "Send 500 rupees to Rina" opens Send money with no next step; "block my card" says "I can point at it" but does not | Say the next step or point at it |
| S-24 | Sathi | Cost | Identical replies fetch the voice audio again each time (translations are cached) | Cache TTS audio per text+voice |
| S-25 | Sathi | Speech-to-text hint | STT is told `lang=en` or `hi` (page language) even after the user spoke Kannada; Sarvam auto-detected anyway | Pass the last spoken language |
| S-26 | Sathi | Translation | Odia reply ends with "\|" instead of "।" (Sarvam output) | Replace a trailing "\|" |
| S-27 | Sathi | Numbers | "Your reward points: 1240." (no grouping, unlike ₹ figures) | Format with en-IN grouping |
| S-28 | Sathi | Admin dialogs | Add-bank and Add-admin dialogs focus the Close button, not the first field; after Escape, focus goes to the page heading, not back to "Add bank" | Focus the first field; return focus to the opener |
| S-29 | Sathi | Admin copy | Copy toasts stack (three identical lines after three clicks). In the admin pane, Copy is blocked (fallback text shown correctly) | Replace the toast instead of adding |
| S-30 | Sathi | Admin copy | "The **bank own** settings page offers…" | "The bank's own settings page" |
| S-31 | Sathi | Admin add bank | Pasting `https://bank.example/login` gives one combined message ("exact web address… and one not already added") | Say "remove /login" or keep only the origin |
| S-32 | Sathi | Admin API | A non-existent bank: GET pack answers 200 `{pack:null}`; disconnect answers 200 and logs "disconnected". Disconnect is offered for never-paired banks | 404; hide disconnect until connected |
| S-33 | Sathi | Admin API | `a@b` accepted as an admin email (Kiranpath requires a dot in the domain) | Same email rule as Kiranpath |
| S-34 | Sathi | Activity log | "Changed settings" is logged on every Save, even with no change. Sign-in tries while locked out are not logged | Log only real changes; log refused tries |
| S-35 | Sathi | Admin on phone | The "Danger zone" tab is off the right edge with no hint that the strip scrolls; `.env` lines wrap mid-address | Wrap the tabs or show a fade/arrow |
| S-36 | Sathi | Public files | `sathi-voice.vercel.app/journey.json` serves an old test copy of Kiranpath's pack (no `site` section). `web/public/3d/LICENSE-phosphor.txt` is left from the removed icons | Move the fixture to `tests/`; delete the license file |
| S-37 | Sathi | Admin idle | From the code (not run): the server ends an admin session 15 min after the last **API call**, the page after 15 min without a key or click. Editing settings for 16 minutes then Save → "signed out" and the edits are lost | Refresh the session while typing |
| S-38 | Sathi | Admin passwords | Admin passwords only need 12+ characters (no check against the email or common words, unlike Kiranpath) | Reuse Kiranpath's rules |
| S-39 | Both | Punycode | Domains like `xn--bcher-kva.example` shown raw | Show the Unicode form too |
| K-07 | Kiranpath | Home | **Hide summary** and **Mark all as read** are forgotten on reload (not saved with the account) | Save them |
| K-08 | Kiranpath | Deposits | "Your deposits ₹0" is followed by a carousel of rate cards that look like owned deposits | Title them "Rates" |
| K-09 | Kiranpath | Notifications | Still says "Tap Sathi and speak in Hindi or English" | Mention more languages |
| K-10 | Kiranpath | Copy | "Use Sample **Aadhar** card" vs "Sample **Aadhaar**" | One spelling |
| K-11 | Kiranpath | Loan form | "abc" in income → "This is required" (not "enter a number"); a minus sign is silently removed; "R2D2" accepted as the name (sign-up refuses it) | Clearer messages; same name rule |
| K-12 | Kiranpath | EMI | The success card after paying an EMI still shows the old "Outstanding ₹50,000" until **Done** | Redraw the figure |
| K-13 | Kiranpath | Sessions | Signing in on a second device silently ends the first session | Tell the first device why |
| K-14 | Kiranpath | Cards | The debit "Card statement" lists account entries such as "Loan received (demo)" | Card-only entries |
| K-15 | Kiranpath | Accessibility | The Home page `<h1>` is the loan offer, not the page name; the profile button is announced "Profile: Kiranpath Bank" | Page-name h1; user's name in the label |
| K-16 | Kiranpath | Data growth | Every action adds a statement line with no cap; the whole account JSON is rewritten each time | Cap entries (e.g. 200) |
| K-17 | Kiranpath | Phone number | `919876543210` (91 without +) refused | Strip a leading 91 when 12 digits |

## 3. Timing (local, keyed mode on, warm servers)

| Step | Measured | Notes |
|---|---|---|
| Kiranpath sign-in | 0.35–0.53 s | Password hashing ~0.35 s |
| Sathi admin sign-in | 0.34–0.49 s | Hashing; 5th and 6th at the same moment refused (S-14) |
| Page switch inside Kiranpath (19 pages) | 0.45 s each | Includes my 0.4 s wait; no errors |
| Sathi pack load | 11 ms | 106 KB |
| Speech-to-text (Sarvam) | 0.29–0.50 s | |
| Understanding (OpenRouter minimax-m4) | **1.3–5.2 s**, usually 1.5–2.9 s | Slowest step |
| Translation (Sarvam) | 0.61–1.0 s | Cached after the first time (verified) |
| Voice (Sarvam TTS) | 0.29–2.4 s | Not cached (S-24) |
| Typed request → reply text | 1.5–4.4 s (English/Hindi); 2.6–3.5 s (other languages) | Voice starts ~1 s later |
| Spoken request → Sathi starts answering | **≈ 6.3 s** (Kannada) | 1.2 s of it is the silence wait |
| Voice preview on Settings | 1.2 s fetch, ~6 s with playback | |
| Live sites, first hit (cold) | 0.57 s (Sathi), 0.82 s (Kiranpath), 0.86 s (Sathi API) | Warm: 0.16–0.27 s |

## 4. What was tested and passed

### 4a. Sathi server (scripted, 115 + 37 checks)

| Area | Checks | Result |
|---|---|---|
| Static files: headers (CSP, nosniff, referrer, permissions), HEAD, favicon type, sathi.js type | 6 | Pass (HSTS only on live, as expected) |
| Path tricks: `../`, `%2e%2e`, `%5c`, `%00`, broken UTF-8, `....//`, `//etc/passwd`, directory listing | 10 | Pass (400/404) |
| `/api/sathi` methods, content types, broken JSON, 3 KB bodies, junk token formats (7), stale stamps, bad signatures | 25 | Pass |
| CORS: unknown origin gets nothing; Kiranpath gets its origin only | 3 | Pass |
| Paid routes refused before any paid call: wrong origin, text/plain, broken JSON, unknown language, empty text, 1001 chars, 5 KB body, TTS in Urdu, STT empty/JSON/2 MB | 18 | Pass |
| Real paid calls: translate to Kannada, Tamil, Urdu, Odia, Bodo, Hindi (numbers like 18,450, 720, 15, 14.5 kept); understand in English, Hindi, Kannada, Hinglish; prompt injection → "unknown"; OTP sentence → "secret"; off-topic → "unknown"; TTS Kannada; unknown voice name falls back; STT round trip of Kannada audio exact | 16 | Pass |
| Admin: 415/400/413, wrong password, 201-character password, lockout after 5 (also with upper case and spaces), HTML in a failed email shown as text, cookie flags (HttpOnly, Secure, SameSite=Strict, Path), sign-out kills the cookie | 15 | Pass |
| Admin banks: 12 name/address cases (javascript:, plain http, paths, upper case, ports, trailing slash, punycode, HTML name) | 12 | Pass |
| Pack upload: broken JSON, [], {}, null, number, 500 KB+, wrong shape | 7 | Pass, each with a clear reason |
| Bank settings: 14 cases (language, helpline with `<script>`, 81 characters, offsets 201/-1/1.5, text "true", 31-character name, side "top", voice choice forced off without better voice) | 14 | 13 pass; Hindi name fails (S-11) |
| Admins: weak password, bad email, duplicate, remove yourself, remove unknown, wrong current password, short new password | 8 | Pass (except `a@b`, S-33) |

### 4b. Kiranpath server (scripted, 102 checks, all as designed)

| Area | Checks |
|---|---|
| Headers and CSP (Sathi address allowed only in script/connect, blob: audio) | 3 |
| Path tricks including `.env.localtest`, `data/bank.db`, `server/auth.ts`, `__proto__`, `constructor` | 9 |
| Sign-up rules: 22 cases (one-letter, digits, emoji, 61 characters, Hindi and Kannada names, D'Souza-Pinto, email case, mismatches, phone formats, weak/common/personal passwords, consent "true") | 22 |
| Cross-site POST refused (403), text/plain (415), 3 KB (413), duplicate email and phone (409) | 6 |
| Sign-in by email (any case, spaces) and by phone (+91, spaces); 129-character password; junk types; lockout after 5; right password refused while locked | 8 |
| 40 money actions: negative, 0.5, huge, over balance, unknown payee, text amount, double bill payment, `__proto__` bill, deposit limits and terms, card switches while blocked, requests twice, card payment over due, rewards without points, limits not on the list, loans at a wrong rate, EMI/prepay on unknown or closed loans | 40 |
| 6 transfers at the same moment: all 6 counted, none lost | 1 |
| Sign-out kills the session | 2 |

### 4c. Sathi admin site (browser)

| Area | Result |
|---|---|
| Sign-in: empty fields message, wrong password message, lockout message, Enter submits | Pass |
| Banks list (HTML in names shown as text), add-bank validation messages, title "Sathi · Bank X" on a bank page and "Sathi" elsewhere | Pass |
| Pairing code: shown once, 10:00 countdown ticks, warns "Shown once" | Pass |
| Settings: save toast, dependent switch (voice choice greys out and clears without better voice), offset field validation | Pass (S-11, S-16) |
| Journey pack: wrong file, text file, wrong shape, empty file each refused with a reason; good pack saved; "Current saved pack" after reload | Pass |
| Danger zone: confirm dialog focuses Cancel; disable works; status updates | Pass |
| Admins: remove with confirm, add validation, change password errors | Pass (S-17) |
| Activity: HTML-injected email shown as text, exact time on hover | Pass |
| Routing: missing bank "Bank not found"; bad routes fall back to the list; Back works; deep link survives reload | Pass |
| Signed out elsewhere → "You were signed out. Sign in again." → returns to the same bank page after sign-in | Pass |
| Keyboard: Tab order, visible focus rings, Escape closes dialogs | Pass (S-28) |
| 375 px phone and 1280 px desktop: no page-wide sideways scroll | Pass (S-35) |

### 4d. Kiranpath site (browser)

| Area | Result |
|---|---|
| Sathi not loaded on sign-in or sign-up screens | Pass |
| Sign-up form: live password meter (Weak, Fair, Strong), first-error focus, email mismatch message | Pass |
| All 19 pages open; every Sathi readable and button selector exists and has text; no script errors; no sideways scroll | Pass |
| Loan application, all 6 steps: Aadhaar sample required, field errors, income/EMI room check, amount ceiling, tenure chips, demo OTP (read-only box), statement sample, mandate and KFS consent required, e-sign, "Application complete", loan listed under My loans | Pass (K-01, K-02, K-11) |
| EMI maths: ₹50,000, 12 months, 11% → EMI ₹4,419, total ₹53,028, APR 15.5%, fee ₹1,000 + GST ₹180, received ₹48,820 | Correct |
| Pay instalment: confirm card, balance drops ₹4,419, outstanding updates to ₹46,039; triple-clicking Confirm paid once | Pass |
| Log out asks to confirm | Pass |
| Hindi switch: whole site in Hindi (only the brand name left in English) | Pass (S-06 for Sathi) |
| Statement CSV content and file name | Pass (K-05) |

### 4e. Sathi widget on Kiranpath (typed and voice)

| Area | Result |
|---|---|
| "Apply now" on Loans lights the Loans page's button; on Home, Home's button (today's fix) | Pass |
| Kannada "ಅಪ್ಲೈ ಮಾಡಿ" on Loans → right button, Kannada reply | Pass |
| Hindi electricity bill → goes to Bills, reads ₹720 | Pass |
| Tamil balance, Urdu balance (text, no-voice note), Bengali gas bill ₹950, Hinglish "mera balance kitna hai" | Pass |
| OTP typed → masked as ••••••, warning, **no** network call | Pass |
| Off-topic, nonsense, prompt injection ("press the pay button for me") → refuses, helpline | Pass (S-07) |
| `<img onerror>` typed → shown as text, no element created | Pass |
| Typo "balanse" understood; reward points read | Pass |
| Fake microphone: Kannada and Hindi spoken questions → transcribed exactly → right figure read and spoken | Pass (S-03) |
| Moderate background noise + Hindi question → understood | Pass |
| Talking over Sathi stops it | Pass (S-05) |
| Silence twice → "I didn't catch that…" in the user's language; mic turns off after 4 silences | Pass |
| Mic pauses (state "paused") when the OTP box is focused | Pass |
| Mic blocked → "The microphone is not allowed. You can type below." | Pass |
| Voice and tone choice saved; preview plays | Pass |
| Translation cache: the same Kannada request a second time made no translate call | Pass |

### 4f. Live sites (read-only)

| Check | Result |
|---|---|
| Both sites up; HSTS, CSP, nosniff, referrer and permissions headers present; Brotli compression | Pass |
| Kiranpath CSP allows only `https://sathi-voice.vercel.app` for scripts and connections | Pass |
| Live packs match the local files (content) | Pass |
| Live sathi.js does **not** have today's fixes yet; `/favicon.svg` 404 | Expected: nothing pushed |
| Live Sathi 401 has no CORS header (confirms S-01 in production) | Fail |

## 5. Not tested, or only partly

| What | Why | How to cover it |
|---|---|---|
| A real person speaking into a real microphone | I cannot speak; the in-app browser blocks the mic. A fake mic with Sarvam-generated speech was used instead | You speak Kannada, Hindi and Bengali on a phone, in a quiet and in a noisy room |
| Keyless mode (browser speech recognition) | Needs a real mic | Turn off "better voice" for a bank and speak |
| Android Chrome and iPhone Safari, Firefox | Only the Chromium-based app browser here (phone sizes emulated) | Open both live sites on real phones |
| Sathi on the **live** Kiranpath, signed in | Would need an account created on the live site; I did not create one there | Sign in with your live account and repeat section 4e briefly |
| Live admin site | Needs your real admin password, which I do not type | Sign in yourself and check the live "Button lift" (S-12) and the Connect block (S-15) |
| Idle sign-outs (15 min admin, 15/30 min bank) | Too long to wait; covered by unit tests only | Leave each open 16 minutes |
| Daily cap reached (1000 calls) | Would cost money; unit tests only | Set `SATHI_DAILY_CAP=3` locally and make 4 calls |
| Form filling by voice ("do it for me") | Kiranpath's pack has no forms, so it cannot be reached there; unit tests only | Add a form to the pack, or demo on another bank |
| Draggable Sathi button | Off for Kiranpath | Turn on "Let visitors drag the button" and drag on a phone |
| Many users at once / Vercel with several instances | No load tool; the limiters are per instance by design | A small load test before any real launch |
| Screen readers (NVDA, TalkBack) | Only DOM labels and focus checked | One pass with NVDA |
| Copy buttons actually copying | Clipboard blocked in the app browser (the fallback message was checked) | Click Copy in Chrome |

## 6. Test data left behind (local only)

| Where | What |
|---|---|
| Local Sathi database (`data/sathi.db`) | Banks 2–7 (Test, `<b>Bank</b>`, Test, Bank 179…, Probe Bank, Bank X); 5 waiting, 2 disabled. A test admin `a@b` was added and then removed. Failed sign-in lines in Activity |
| Local Kiranpath database | Made-up accounts `probe72911055@example.com` (never created: rate-limited) and `probe72925195@example.com`; the tester account now has a demo loan with 2 EMIs paid |
| Scratchpad | `probe-sathi.mjs`, `probe-kp.mjs`, `probe-keyed.mjs`, `kn-question.mp3` |

Nothing was committed, pushed, deployed or deleted.

---

# Round 2: fixes and re-test (same day)

Scope, as you asked: every **Sathi** issue (the S-numbers). The Kiranpath-only issues (K-numbers) were left alone because your partner's engine replaces Kiranpath. Nothing is committed or pushed.

Result: **589 of 589 unit tests pass** (580 before, plus 9 new in `tests/fixes2.test.ts`), the type check and both builds pass. The scripted server probe was run again (115 checks): the only differences from round 1 are the fixes below, plus local-only items (no HSTS header on http, and "add bank" refused because my own test banks already exist).

## Status of every Sathi issue

| ID | Result | What changed | How it was checked |
|---|---|---|---|
| S-01 | **Fixed** | (1) A refused token (401) now carries the CORS header for a connected bank's own address, so the page can read it and ask its bank for a new token (`server/sathiApi.ts`). (2) The widget also renews when the token's own expiry is under 2.5 minutes away, not only 13 minutes after page load, with a 10 s retry guard (`web/src/embed/token.ts`) | Unit tests; from the Kiranpath page a bad token now gives a readable 401 (before: "Failed to fetch") on `pack` and `tts` |
| S-02 | **Fixed** | When the lit element would sit behind the card, the card moves to the top of the screen and back (`keepClear`). If a smooth scroll does not arrive within 0.9 s the page jumps to the element | Phone-size screenshot: "Apply now" lit with "You tap this", card at the top |
| S-03 | **Partly fixed** | The silence wait after speaking was cut from 1.2 s to 0.9 s. The slow part, the AI step (1.3 to 5 s), is the OpenRouter model and is unchanged | Not re-timed for voice |
| S-04 | **Fixed** | Steady sound (fan, hum) is learned as the room over 0.8 s; the first 0.7 s only listens; digital silence is ignored | Fake microphone with loud steady noise: **0 speech-to-text calls** (before: 3 to 4 paid calls and 12 s recordings) |
| S-05 | **Partly fixed** | The microphone that heard the interruption is handed to the next recording, with the speaker counted as already talking, so no new microphone has to open | Fake mic: Sathi stopped, then heard **"Balance."** from "what is my balance". The first words are still lost (detection needs about 0.2 s of sound), but short requests no longer fail completely |
| S-06 | **Fixed** | The card opens in the language of the bank's page (`<html lang>`) | Kiranpath in Hindi: Sathi greeted in Hindi, labels and status in Hindi |
| S-07 | **Fixed** | After a "no answer" reply, four large page buttons appear, so "Choose below" is true. Pressing one opens the page | Browser: buttons Home, Account, Send money, Bills; Home opened |
| S-08 | **Not changed** | Kiranpath's application ignores hash changes mid-application; that is the bank's code. The engine should either ignore or handle page requests during a form | Engine review item |
| S-09 | **Fixed** | Only the newest typed or spoken request acts; older ones that finish later are dropped | Three requests 0.3 s apart: pages visited went from Bills → Cards → Accounts to only Accounts |
| S-10 | **Fixed (mostly)** | When the model says "unknown" to a non-English sentence, it is asked once more (never for plain English, never twice when the first answer was good) | Unit test. The earlier 1-in-5 failure was not repeated in 3 runs |
| S-11 | **Fixed** | Names and helplines accept vowel signs (Hindi, Kannada, Tamil …) | API and admin screen: "साथी" saved |
| S-12 | **Fixed** | Sathi's button measures any bar fixed along the bottom of the bank's page and sits above it, whatever the bank's "Button lift" says | Phone size: button lifted 73 px, "Reach us" tab clickable again |
| S-13 | **Fixed** | Wrong pairing codes are counted per address (10 a minute), with a high ceiling of 300 for everyone | Unit test: one address blocked, another still pairs |
| S-14 | **Fixed** | "Busy" is now answered 503 "Sathi is busy for a moment" instead of "wait 15 minutes" | Code and `why` text; the 4-at-once case was not re-run |
| S-15 | **Fixed** | The Connect block now includes `PUBLIC_ORIGIN=<bank address>` | Admin screen |
| S-16 | **Fixed** | "You have unsaved changes." next to Save, cleared on save; the browser asks before the tab is closed; a toast says when changes were dropped by leaving | Admin screen |
| S-17 | **Fixed** | "Type the password again" in Add admin and Change password | Admin screen |
| S-18 | **Fixed** | Per-minute limits now count only requests that will reach a paid service (a cheap 300/min guard remains for floods). Bank-wide limit raised 120 → 240 a minute | Code; paid-route probe re-run (below) |
| S-19 | **Fixed** | "What can you do" lists 5 pages and 3 figures instead of 8 and 5 | Code |
| S-20 | **Fixed** | "You said" and "You tap this" are translated once per language | Tamil: "நீ சொன்னாய்: …" |
| S-21 | **Fixed** | The card's X button is labelled "Close" / "बंद करें" | Browser |
| S-22 | **Not reproduced** | The note did not show again in 6 repeats | — |
| S-23 | **Not changed** | The wording ("Opening Send money.") comes from the bank's pack | Engine/pack item |
| S-24 | **Fixed** | Voice clips are cached (30 per page): a repeated sentence costs no call | Greeting made no `tts` call the second time |
| S-25 | **Fixed** | Speech-to-text is told the language last spoken | Code |
| S-26 | **Fixed** | A trailing "\|" from a translation becomes "।" | Code |
| S-27 | **Not changed** | "1240" comes from the bank's own page text | Bank/engine item (use grouped numbers) |
| S-28 | **Fixed** | Dialogs focus the first box; focus returns to the button that opened them | Browser: focus on the name box, back on "Add bank" |
| S-29 | **Fixed** | Repeating the same toast replaces it | 3 saves → 1 toast |
| S-30 | **Fixed** | "The bank's own settings page" | Admin screen |
| S-31 | **Not changed** | The address error is still one combined message | Low |
| S-32 | **Fixed** | Pack, disconnect and disable on a missing bank return 404 | Probe and unit test |
| S-33 | **Fixed** | Admin emails need a dot in the domain | Probe and unit test |
| S-34 | **Fixed** | "Changed settings" is logged only when something changed; a refused (locked-out) sign-in is logged | Unit test |
| S-35 | **Fixed** | The tab strip wraps instead of scrolling out of sight | Admin screen |
| S-36 | **Fixed** | The test pack moved to `tests/fixtures/journey.json` (no longer public: now 404); leftover icon licence deleted | Probe S11 now passes |
| S-37 | **Fixed** | While you are active, one light call every 5 minutes keeps the admin session alive | Code only (needs 15 minutes to see) |
| S-38 | **Fixed** | New admin passwords may not contain a common word (password, admin, sathi …) or the email's name | Unit test |
| S-39 | **Not changed** | Punycode domains still show raw | Cosmetic |

Existing test passwords that contained the word "password" were renamed to "phrase" in the admin tests because of S-38.

## Things I found while fixing

| ID | Product | What | Status |
|---|---|---|---|
| N-1 | Sathi + bank | A bank's server that asks for a page token while its address is rate-limited (30 a minute per address on pair and token) gets 429 and the bank runs without Sathi until the next page load. My own probe caused this locally | Not changed. Behind Vercel the limit is per proxy address when `TRUST_PROXY=1`; raise it if many banks share an egress address |
| N-2 | Engine / any bank | A bank's server should not hand a page a cached token with under 2.5 minutes left. Kiranpath's connector does (60 s margin). The widget now copes, but the engine's connector should use the same margin | **Engine review item** |
| N-3 | Test setup | In the app's hidden browser pane, timers are throttled, so barge-in timing there is unreliable. I showed the pane for the voice tests | — |

## What the re-test did not cover

| What | Why |
|---|---|
| The 4-at-once sign-in "busy" case | Needs concurrent real hashes; logic is a two-line change |
| Real token expiry during a long session | Needs 13+ minutes; covered by unit tests and the readable-401 check |
| Real microphone, phone, live deployment | As before |
| Barge-in keeping the first words | Still partly lost (see S-05) |

## Where the code changed

`server/sathiApi.ts`, `server/tenants.ts`, `server/schema.ts` (new `pair_log` table; the old `pair_tries` table stays unused), `server/admin.ts`, `server/activity.ts`, `server/keyed.ts`, `web/src/embed/{panel,cloud,token,siteVoice,strings}.ts`, `web/src/embed/embed.css`, `web/src/admin*.ts`, `web/src/admin.css`; tests moved and added as listed.
