# Sathi: Design system

## 1. Brand identity

- **Name:** Sathi (साथी), "companion".
- **Promise:** "Boliye, hum saath hain." / "Speak. We're with you."
- **Personality:** patient, plain, honest. A helpful neighbour, not a salesman.
- **Voice:** one or two short sentences, everyday words, no urging to borrow.
- **Two looks:** DemoLoan looks like a plain bank app; Sathi looks distinct, so users know who is speaking.

## 2. Colour and theme

Light theme only for Round 2.

| Token | Hex | Use |
|---|---|---|
| `--color-primary` | `#0F6E64` | Sathi button, primary actions |
| `--color-primary-dark` | `#0A4F48` | Pressed state, headings on tint |
| `--color-primary-tint` | `#E6F4F1` | Sathi panel, captions |
| `--color-bank` | `#1E3A8A` | DemoLoan header |
| `--color-highlight` | `#F59E0B` | Field highlight ring only |
| `--color-bg` | `#F8FAFC` | Page |
| `--color-surface` | `#FFFFFF` | Cards, inputs |
| `--color-text` | `#111827` | Body text |
| `--color-text-muted` | `#4B5563` | Secondary text |
| `--color-border` | `#6B7280` | Input borders |
| `--color-success` | `#15803D` | Done |
| `--color-danger` | `#B91C1C` | Errors, stop |

Never rely on colour alone: pair it with an icon or text. Do not put white text on the highlight colour.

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
| Sathi button | 64px circle, bottom right, 16px inset, never covers the main button |
| Sathi panel | Bottom sheet, max 45% of height, state label, captions, stop button |
| State label | Listening, Thinking, Speaking, Waiting for yes: icon plus word |
| Highlight | 3px highlight ring, soft glow, arrow; field scrolled into view above the panel |
| Confirm card | The exact action, large **Yes** and **No** buttons |
| Undo bar | What changed, Undo button, stays until the next action |
| Mode chooser | Two large cards: "Do it for me" and "Show me" |
| Fallback buttons | Do it for me, Show me, Explain fees, Talk to the bank |
| KFS table | Label left, amount right, large figures |
| Demo badge | "Demo: no real loan or data" on every screen; shows keyless or keyed |

Accessibility: touch targets 48px or more, visible focus ring, captions announced with `aria-live="polite"`, every voice step also possible by touch, respect `prefers-reduced-motion`.

## 6. Icons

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

## 7. Responsive breakpoints

Mobile first.

| Name | Width | Layout |
|---|---|---|
| Base | 360px and up | One column |
| Tablet | 600px and up | Centred column, max 480px |
| Desktop | 1024px and up | Phone-width app centred; Sathi panel beside it |

No horizontal scroll at 320px.

## 8. Fonts

- `Noto Sans` for Latin, `Noto Sans Devanagari` for Hindi, `Noto Sans Bengali` for Bengali.
- Self-host the files so the app does not depend on a font server.
- Stack: `"Noto Sans", "Noto Sans Devanagari", "Noto Sans Bengali", system-ui, sans-serif`.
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

Use `rem` units. Never below 14px. Line height stays generous for Devanagari and Bengali marks. Format amounts as ₹1,25,000.
