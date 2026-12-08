# Bank Studio engine: review, 2026-12-08

Reviewed: `Bank-Studio-engine.zip` and `ENGINE-CONTEXT.md`, against Sathi on branch `bank-app`. Everything was done in an extracted copy at `C:\Users\sarth\OneDrive\Desktop\BankEngine-review\` (original in `orig\`, patched in `x\bank\`, samples built from each in `gen\` and `gen2\`). Nothing was changed in Sathi except this file and one paragraph in Memory.md. Nothing committed or pushed. No real keys, no network except localhost.

## Verdict

**Close, but not ready as shipped. With patches 01 to 07 it is ready for a first live rehearsal.** The engine does what ENGINE-CONTEXT.md says: it builds a working bank from a form, pairs with Sathi correctly, loads Sathi only after PIN sign-in, and its pack passes Sathi's own validator. What blocked it:

1. **Token never renewed (fixed, patch 02).** The page did not set `data-token-url`, so after about 15 minutes the voice, AI and translation would quietly stop working. This is the same bug as TestReport S-01 and N-2.
2. **Dock layout hid the "More" tab (fixed, patch 04).** The floating tab bar sits 10 px above the screen edge, so Sathi did not see it as a bottom bar and its button covered "More".
3. **Could not be hosted on Vercel (files added, patches 01 and 06; not tried on a real Vercel).** The key was a file on disk, the server could not run as a function, and the rate limit saw every visitor as one address.
4. **Not yet tested with the real Sathi, a real phone and a real microphone.** That is the remaining gate.

Not blockers, but know them: all three banks share one pack, one set of loan terms and one customer ("Arjun"). That is the engine's design, not a bug.

## Claims in ENGINE-CONTEXT.md

| Claim | Result |
|---|---|
| Pairs once with a code, key kept in `.sathi-key` | True (`server.js:41-56`). Fails on a read-only disk, now handled (patch 01). |
| Page token minted per request, never cached | True. Signature, stamp and `siteId` types match Sathi's `/api/sathi/token`. |
| Sathi loads after PIN sign-in only | True (`src/main.js:98-109`, guarded by `U.authed`). |
| Look differs per bank, same DOM and ids | True for sidebar, rail, topnav, banner, dock. CSS only. |
| Pack is made for each bank | **Partly false.** It is Lumen's pack with names swapped (`studio/core.js:272`). Compared kavis and beliva: 8 lines differ, all names and greeting. `terms` identical, holder "Arjun" identical. |
| All tests pass | Node tests pass. The Python Playwright suites could not run on this machine (not tested). |

## Checks a to i

| ID | Area | Finding | Severity | file:line | Fixed? |
|---|---|---|---|---|---|
| a1 | Connector | Pair, token and pack calls match Sathi. `siteId` is a number, stamp a string, HMAC over `stamp.body`, fresh token each call. | Pass | `server.js:47-65` | n/a |
| a2 | Token refresh | No `data-token-url`, so the widget cannot renew; keyed mode dies after about 15 min. | **Blocker** | `src/main.js:106` | Yes, 02 |
| a3 | Token endpoint | `/sathi-token` has no sign-in check; a non-browser client can forge `Origin` and mint tokens. Limited by Sathi's own caps and a 30-per-window limit here. | Medium | `server.js:97-111` | No |
| b1 | CSP | `script-src`, `connect-src` and `media-src blob:` cover what Sathi needs. No worker or inline style needed. | Pass | `server.js:84-91` | n/a |
| b2 | Mic permission | `microphone=(self)` is right for a page-loaded widget. `frame-ancestors 'none'` is fine here. | Pass | `server.js:83,91` | n/a |
| c1 | Pack validation | Passes Sathi's `validatePack`; all 146 selectors exist and are visible at 375 px on the three layouts tested. | Pass | `validate-pack.js`, `tools/make-pack.py` | n/a |
| c2 | Pack per bank | Not derived per bank; element tree must stay identical to Lumen's. | Medium | `studio/core.js:272` | No (design) |
| c3 | Hindi text | Hindi strings contain the Latin bank name. | Low | pack | No |
| d1 | Button lift, dock | `barHeight()` ignores a bar with a gap above the edge (`bottom >= innerHeight - 2`), so the button covered "More". | High | Sathi `web/src/embed/panel.ts:75-84`; engine `src/styles.css:569` | Yes, 04 (engine side). 08 is an optional Sathi-side tolerance. |
| d2 | Button lift, rail | Rail bar is 70 px and reaches the edge; detected correctly. Suggested setting right side, lift 80 px. | Pass | `studio/core.js:227-230` | n/a |
| d3 | Dock note text | The "suggested setting" text for dock was wrong after the CSS change. | Low | `studio/core.js:230` | Yes, 06 |
| e1 | Devanagari digits | A Hindi keyboard types digits like "५०००"; the transfer and FD amounts dropped them (became 0). | Medium | `src/flows.js:3, 98, 223` | Yes, 03 |
| e2 | Decimals | Sathi's form fill drops the decimal point (100.50 becomes 100). Sathi issue, same as TestReport. | Medium | Sathi `parseAmount`, `forms.ts` | No (Sathi side) |
| e3 | Form fill reaches handlers | Native setter plus bubbling `input` and `change` events trigger the engine's `I.*` handlers. Verified. | Pass | Sathi `fill.ts` | n/a |
| f | `<html lang>` | Follows the page language, set at load and on switch. | Pass | `src/main.js:30,81` | n/a |
| g1 | Guard and protect | Money, PIN and consent buttons are marked. Sathi never presses anything. The 23 unprotected buttons are navigation or read-only. | Pass | `tools/make-pack.py:276` | n/a |
| g2 | PIN pad | The transaction PIN pad keys (`#m-pin-0..9`, bio, delete) were not in `protect`, so the mic stayed on while the user said or typed digits. | Medium | `tools/make-pack.py:276` | Yes, 05 |
| g3 | `data-sathi-protected` | The engine sets it (`src/i18n.js:82`) but Sathi does not read it. Only the pack's `protect` list counts. | Info | `src/i18n.js:82` | No (document it) |
| h1 | Differences between banks | Layout and colour differ; behaviour, loan terms and customer are identical. | Info | `studio/core.js:272` | No |
| h2 | Phones | Topnav and banner use a chip strip; 12 items need a swipe. | Low | `src/styles.css` | No |
| h3 | Laptop, dock | Open Sathi card overlaps the dock's right end under about 1340 px. | Low | `src/styles.css` | No |
| h4 | Live redraw | Redraw of live figures pauses while Sathi is on the page; numbers can be stale until the next navigation. | Low | engine | No |
| i1 | Key storage | Key is a file; Vercel disk is read-only. | **Blocker** | `server.js:41-43` | Yes, 01: `SATHI_KEY` env var |
| i2 | Serverless | No handler export, no `api/` function, no rewrites. | **Blocker** | `server.js:116, 131` | Yes, 01 and 06: `module.exports = handle`, `api/server.js`, `vercel.json` |
| i3 | Rate limit | Uses `req.socket.remoteAddress`; behind Vercel everyone shares one address, so a few visitors lock out all others. | High | `server.js:107` | Yes, 01: `TRUST_PROXY=1` |
| i4 | Host | `HOST` defaults to `127.0.0.1`; a platform host needs `HOST=0.0.0.0`. | Low | `server.js:14` | No (README note) |
| i5 | Build scripts | Python build scripts have no `encoding='utf-8'` and write CRLF on Windows; need `PYTHONUTF8=1` and LF-stripping. | Low | `build.py`, `tools/*.py` | No |

## Changes and patches

Patches are in `C:\Users\sarth\OneDrive\Desktop\BankEngine-review\patches\`. 01 to 07 are already applied in `x\bank\`. Each applies cleanly to a fresh copy of the original (checked). Rebuilt output files (`public/app.js`, `styles.css`, `index.html`, `journey.json`, the demo html, the context doc, `bank-studio.html`, `studio/template.json`) are LF-normalised.

| Patch | What | Why |
|---|---|---|
| 01-server-key-env-proxy-handler | `server.js`: key from `SATHI_KEY` env first, then file; skip pairing when the disk is read-only (saves the one-time code); `TRUST_PROXY=1` uses the first `X-Forwarded-For`; exports `handle`, listens only when run directly | i1, i2, i3 |
| 02-widget-token-url-refresh | `src/main.js`: `s.dataset.tokenUrl = '/sathi-token'` | a2 |
| 03-devanagari-digits | `src/flows.js`: `asc()` converts Devanagari digits in `num`, `I.tprev`, `I.fdcalc` | e1 |
| 04-dock-tabbar-visible-to-sathi | `src/styles.css`: nav reaches the screen edge; the floating pill is drawn with `::before` | d1 |
| 05-pin-pad-protected | `tools/make-pack.py`: PIN pad keys added to `PROTECT` | g2 |
| 06-vercel-files-and-dock-text | `studio/core.js`: generated banks include `api/server.js` and `vercel.json`; dock note text corrected; README "Deploy on Vercel" section; `.env.example` lines | i2, d3 |
| 07-server-test | New `test/server_env.js`, 9 checks (key from env, handler export, no key gives empty token, rate limit with and without proxy trust). Added to `test/all.sh` and the studio tests list | covers 01 |
| 08-SATHI-repo-suggestion-barheight-tolerance | **Not applied.** One-line tolerance in Sathi's `barHeight()` so a bar a few px above the edge still counts | optional second line of defence for d1 |

How to apply (from a fresh engine copy; do not run inside the Sathi repo):

```powershell
cd <engine folder>
git apply --check ..\BankEngine-review\patches\01-server-key-env-proxy-handler.patch   # repeat for 02..07
git apply ..\BankEngine-review\patches\01-server-key-env-proxy-handler.patch
```

Or simply copy the whole `x\bank\` folder over the engine. After applying, rebuild with `PYTHONUTF8=1`, then strip CRLF from generated files (or ask the partner to fix the scripts: i5). Patch 08 applies in the Sathi repo only if the owner wants it.

Test results after patches: `node test/server_env.js` passes (9 of 9). Four bank samples (Lumen plus kavis, beliva, samina) were generated and served on localhost; their packs pass `validatePack`. The built page now carries `data-token-url`; the actual renewal was not waited out (see below). Layouts checked at 375 px and desktop for sidebar, rail, banner, dock.

## What was NOT tested

- The real Sathi (no keys, no pairing, as instructed). The connector was tested against a stand-in that checks the same signature.
- A real phone and real microphone (speech, noise, talking over Sathi).
- A real Vercel deployment. The files, env vars and the README steps follow Vercel's documented behaviour but have not been run there.
- A 13 minute session on the live widget (the renewal was shown with the harness, not waited out in real time).
- The Python Playwright suites (cannot run on this Windows setup).
- Browsers other than Chromium; iOS Safari for the dock layout and safe-area padding.
- Forged-origin token minting beyond reading the code.
- Topnav on a laptop at all widths.
- Load or abuse testing.

## Next steps

**Owner**
1. Copy `x\bank\` (or apply patches 01 to 07) onto the engine. Decide on 08.
2. On a laptop: start one generated bank with `PUBLIC_ORIGIN` set to its final `https://` address, register that origin as a site in the Sathi admin, pair once with the code, then read `.sathi-key`.
3. Ask before deploying (project rule). When approved: Vercel env vars `SATHI_URL`, `SATHI_SITE_ID`, `SATHI_KEY`, `PUBLIC_ORIGIN`, `TRUST_PROXY=1`, `HOST=0.0.0.0`; deploy; open the site on a real phone.
4. Rehearse for 15 minutes on that phone: sign in, ask for a transfer in Hindi, check the lit button is not hidden, check the dock "More" tab, leave it idle past 15 minutes and ask again.
5. Fix Sathi-side decimals (e2) before the finale if the demo shows an amount with paise.
6. Add a line to PartnerBrief.md: Sathi ignores `data-sathi-protected`; use the pack's `protect` list.

**Partner**
1. Take patches 01 to 07 into the engine source (not only the generated output) so every new bank gets them.
2. Generate the pack per bank (names, terms, customer) or say clearly that all banks share Lumen's.
3. Add `encoding='utf-8'` and `newline='\n'` to the Python build scripts.
4. Add a sign-in check or a same-origin check to `/sathi-token` (a3).
5. Deploy one bank on Vercel and run the Playwright suites on a machine where they work.
6. Replace the Latin bank name in Hindi pack strings.
