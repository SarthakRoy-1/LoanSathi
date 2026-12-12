# Sathi: Design system

> **2026-12-07:** Sathi is now a B2B service and the Kiranpath demo bank moved to its own repository. Parts below about the bank screens describe the Round 2 build; README.md and Architecture.md section 3 show what this repo holds now.

## 1. Brand identity

- **Name:** Sathi (साथी), "companion".
- **Promise:** "Boliye, hum saath hain." / "Speak. We're with you."
- **Personality:** patient, plain, honest. A helpful neighbour, not a salesman.
- **Voice:** one or two short sentences, everyday words, no urging to borrow.
- **Two looks:** the made-up lender, Kiranpath Bank, looks like a real mobile lending site (app bar, home, step bar, cards). The footer on every screen and a note at the OTP box say it is a prototype. Sathi looks distinct (a dark floating toolbar with a teal accent).

## 2. Colour and theme

Light theme only for Round 2.

| Token | Hex | Use |
|---|---|---|
| `--color-primary` | `#0F766E` | Sathi button, primary actions |
| `--color-primary-dark` | `#99F6E4` | Pressed state, headings on tint |
| `--color-primary-tint` | `#0F2B2A` | Sathi panel, captions |
| `--color-bank` | `#2563EB` | DemoLoan hero, logo, step circles |
| `--color-bank-dark` | `#070A14` | Demo notice, footer, headings on white |
| `--color-line` | `#273048` | Card and table borders |
| `--color-highlight` | `#F59E0B` | Field highlight ring only |
| `--color-bg` | `#0C1020` | Page |
| `--color-surface` | `#161C30` | Cards, inputs |
| `--color-text` | `#F3F5FB` | Body text |
| `--color-text-muted` | `#AAB3C8` | Secondary text |
| `--color-border` | `#6B7694` | Input borders |
| `--color-success` | `#4ADE80` | Done |
| `--color-danger` | `#FCA5A5` | Errors, stop |

Never rely on colour alone: pair it with an icon or text. Do not put white text on the highlight colour.

**Dark banking look (2026-11-28):** the whole app is dark. White text on coloured buttons uses `--color-on-accent`; headings use `--color-heading`; links and icons use `--color-link`; the home panel runs from `--color-hero-top` to `--color-hero-bottom`; the Sathi promo card uses `--color-promo`. The app presents as Kiranpath Bank, a made-up bank (logo in `web/public/logo.svg`). Files: `bank.ts` (header, home, bottom bar), `bankMoney.ts` (statement, send, deposits), `bankLoans.ts` (offers, instalment calculator, demo loans and repayments), `bankBills.ts` (25 sample bills by category, auto-pay choice, paid list), `bankCards.ts` (debit and credit card, statements, limits, block, rewards, the bank's own advertisements, marked, below the card's own content), `bankMore.ts` (profile, settings, notifications, search, help), `bankUi.ts` (shared pieces), `account.ts` (sample account in memory). Home shows the logo with notification, search and log-out buttons, the account line, balance, a foldable summary of four figures that are links (card outstanding, deposits, loans outstanding, score), then the loan card with Start and a Sathi button, recent activity, bills due (running loan instalments first), send money and one row of the bank's own offers. From 960px home flows in two columns without gaps. Bottom bar pages show their title in the header; other bank pages show a back arrow. Log out asks first, then reloads, which clears everything. Money actions use saved sample payees only and ask for Confirm; there is no box for mobile, account, UPI, card or PIN numbers. The application shows a three-part step bar. On bank pages Sathi opens pages, reads figures and lights up buttons (`sathi/bankVoice.ts`, parts marked `data-sathi`); the page is not dimmed away from home, and she never presses anything there.

## 3. Spacing

4px base: `--space-1` 4, `--space-2` 8, `--space-3` 12, `--space-4` 16, `--space-5` 24, `--space-6` 32, `--space-7` 48.

Screen padding 16. Gap between fields 16. Between sections 24.

## 4. Border radius

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | 6px | Chips |
| `--radius-md` | 10px | Inputs, buttons |
| `--radius-lg` | 16px | Cards, Sathi panel |
| `--radius-full` | 999px | Sathi button, mic |

## 5. Components

| Component | Spec |
|---|---|
| Primary button | 48px high, full width on mobile, primary fill, white text |
| Secondary button | 48px, white, primary border and text |
| Input | 48px, label above, 1px border, error text below |
| Sathi button | 68px circle, bottom right, 16px inset; drag it anywhere in the column (kept inside the screen; a movement under 6px is a tap); never covers the main button |
| Sathi panel | Bottom sheet, max 45% of height, state label, captions, stop button |
| State label | Listening, Thinking, Speaking, Waiting for yes: icon plus word |
| Highlight | 3px highlight ring, soft glow, arrow; field scrolled into view above the panel |
| Confirm card | The exact action, or every answer to be filled, with large **Yes** and **No** buttons |
| Undo bar | What changed, Undo button, stays until the next action |
| Mode chooser | Two large cards: "Do it for me" and "Show me" |
| Fallback buttons | Do it for me, Show me, Explain fees, Talk to the bank |
| Credit score meter | Half-circle SVG arc above the e-KYC form, after the loan details are in, with the instalment summary under it; score, band word and "sample, not from CIBIL" note as text. On first appearance the arc sweeps and the number counts up for about 2 seconds (skipped under reduced motion). Sample scores are 650 to 900, so the arc is primary (Good) or success (Excellent, 750+) |
| KFS table | Label left, amount right, large figures |
| Prototype notice | A "Prototype" label at the top of every page, one line in the footer, a note under each sample button and on the final screen |

Accessibility: touch targets 48px or more, visible focus ring, captions announced with `aria-live="polite"`, every voice step also possible by touch, respect `prefers-reduced-motion`.

## 6. Icons

**2026-12-10, widget (`sathi.js`) mic colours (owner):** red `--off #ef4444` when the mic is off (also paused on a secret box), red as well (owner, 2026-12-12: only red and green) `--speaking #ef4444` while Sathi speaks, green `--listening #4ade80` when the customer can speak; the status dot and the minimised button's ring use the same three, and the mic's label says the state in words.

**2026-11-29 (icons replaced 2026-12-07):** every icon is a Google Material Symbols (Outlined) path inlined in `icons.ts`; Phosphor is no longer used. Ads, offer tiles, empty screens, the walkthrough and the finished screen use Microsoft Fluent 3D pictures from `web/public/3d/` (MIT licences kept there). Listening uses `--color-listening` (green) and speaking `--color-speaking` (red), each with its word. Sathi can be minimized to a pill where a wave in those colours replaces the microphone; it keeps talking and listening, and the page can be used. A greeting asks for the language when the app opens, followed by a walkthrough whose arrow points at the Sathi button, the loan Start button and Reach us.

Lucide, inline SVG, 24px, 2px stroke, with a text label.

| Meaning | Icon |
|---|---|
| Speak | `mic` |
| Stop | `square` |
| Speaking | `volume-2` |
| Language | `languages` |
| Yes / No | `check` / `x` |
| Undo | `undo-2` |
| Protected step | `lock` |
| Help | `phone` |

## 7. Layout

Phone first: one column, at most 430px wide, centred. From 960px every screen fills the window: sign-in and sign-up split into a bank panel and the form; the bank has a side menu with every page and two columns of cards; the loan application stays one centred column, at most 680px wide. The home page opens with heading, intro, a small picture, three points, Start and the Sathi card; loan offers are one swipeable row; how it works, documents, questions and safety are folded sections. No horizontal scroll at 320px. Choices are tap buttons; Sathi is a round button that opens a dark floating toolbar (text box and mic, language and close buttons) under a message bubble that keeps Yes and No in view and shows moving bars while Sathi speaks. While it is on, the page is slightly dulled, not blurred, and taps on it do nothing; only a step that is the user's to press, plus the OTP box or Aadhaar upload button and that screen's Continue, stay pressable. Only the close button ends it.

## 8. Fonts

- `Noto Sans` for Latin, `Noto Sans Devanagari` for Hindi.
- Self-host the files so the app does not depend on a font server.
- Stack: `"Noto Sans", "Noto Sans Devanagari", system-ui, sans-serif`.
- Weights: 400, 600, 700.

## 9. Typography

| Style | Size / line height | Weight |
|---|---|---|
| Title | 24 / 32 | 700 |
| Heading | 20 / 28 | 600 |
| Body | 16 / 26 | 400 |
| Caption (Sathi speech) | 20 / 30 | 600 |
| KFS amount | 28 / 36 | 700 |
| Small | 14 / 22 | 400 |

Use `rem` units. Never below 14px. Line height stays generous for Devanagari marks. Format amounts as ₹1,25,000.

## 10. Admin console (2026-12-07)

The admin site (`web/index.html`, `web/src/admin*.ts`, `admin.css`) is a separate, quiet B2B look, not the bank look above. English only. System font stack, no external fonts or icons. Light and dark follow `prefers-color-scheme`.

- **Shell:** 248px sidebar (Sathi mark, Banks, Settings, Admins, Activity, signed-in email, sign out). Under 900px it becomes a 56px top bar with a menu button. Hash routes: `#/banks`, `#/banks/ID`, `#/settings`, `#/admins`, `#/activity`.
- **Tokens (CSS variables in `admin.css`):** `--bg #f4f6f8`, `--surface #fff`, `--ink #0f172a`, `--muted #566074`, `--line #e2e6ec`, `--accent #0f766e` (same teal as `--color-primary`), `--danger #b42318`; status pills use `--ok-*`, `--warn-*`, `--off-*` pairs. Dark values sit in the media query. Radius 9px controls, 10px inputs and 14px cards. Focus ring 2px `--focus`.
- **Pieces (`adminUi.ts`):** buttons (primary, ghost, danger, small), pills, switch, fields with inline errors, `<dialog>` modals (Esc closes, focus returns), confirm dialog, toasts (`role=status`), tabs (arrow keys), skeletons, empty states, error banner with retry, code block with copy.
- **Icons:** Google Material Symbols (Apache 2.0), path data copied into `adminIcons.ts` and built with `createElementNS`.
- **Tab icon and title:** `web/public/favicon.svg` is the Material Symbols `mic` in white on a teal (`--accent`) rounded square. The tab reads "Sathi", or "Sathi · <bank name>" on a bank page.
- **Rules kept:** `textContent` only, no inline styles or scripts, touch targets 44px on narrow screens, `prefers-reduced-motion` respected.

## 11. Motion (2026-12-10)

Motion means a state change; it never carries information that the words do not. One easing, `--ease-out: cubic-bezier(.2, .8, .2, 1)`, no bounce; 160 to 300 ms (a success pulse 600 ms). `prefers-reduced-motion` turns all of it off. Never animate figures or other financial values.

| Moment | Widget (`embed.css`, `panel.ts`) | Admin (`admin.css`, `adminUi.ts`) |
|---|---|---|
| Entrance | Card wiped open from the button's corner; offered choices wiped in (not in the walkthrough) | Pairing code and folded section wiped in; dialog pops over a fading dim |
| Changed icon | `.swap`: fade through 3px blur | Same, on the "Saved" and "Copied" tick |
| Waiting | "Thinking…" with a pulsing dot, at once | Same button, spinner and "Saving…" (`busy()`) |
| Success | One inset pulse: green only when the bank's page says done, teal for a form or voice ready | Same button turns into a tick and "Saved", only after the server's 200 (`succeeded()`) |
| Focus | A lit **button** that is the customer's to press dulls the rest of the page; takes no taps, and a press elsewhere removes it. Boxes are never dimmed around | Modal dialogs only |
| Boundary | A dragged button gives a few px past the edge and eases back | none |

Routine things (tabs, switches, messages, mic state, typing) stay immediate. Targets: widget header buttons 42 by 44 px hit area, mic 48px; admin 44px under 900px, save bar sticks to the bottom, toasts at the top there.
