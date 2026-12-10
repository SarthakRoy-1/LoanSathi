# Sathi: Product Requirements

> **2026-12-10:** Sathi is now a B2B voice helper that banks add to their own sites, built for the finale on 13 Dec. The text below describes the Round 2 loan-app build and is kept as history. What the product does today is in README.md and DONE.md.

Background, hackathon rules and sourced statistics are in [CONTEXT.md](CONTEXT.md).

## 1. What to build (product overview)

Sathi is a voice assistant that lives inside a loan app and helps a first-time borrower finish the application in their own language. A bank or lender adds it as a widget.

For Round 2 we build:

| Part | What it is |
|---|---|
| **DemoLoan** (shown on screen as Kiranpath Bank, inside a sample bank app with made-up account, payment, bill, card and deposit pages that move no money) | A mobile-first simulated loan app with seven screens: Welcome, **Aadhaar upload** (file stays on the device, unread), **Loan details form** (with a sample credit score meter), Aadhaar e-KYC with OTP, Upload bank statement, Auto-debit mandate, Key Fact Statement (KFS) review with e-sign |
| **Sathi widget** | A floating button on every screen. Voice in, voice out, captions, field highlight, and actions after a spoken yes |
| **Journey pack** | A JSON file that is the only source of truth: screens, fields, explanations, fees, allowed actions |
| **Small server** | Serves the app. Calling Sarvam and Claude when keys exist is planned, not built |

## 2. Problem

First-time borrowers in tier 2/3 towns and rural India can speak confidently but struggle to read English or formal Hindi loan screens. They get stuck at e-KYC, document upload, the auto-debit mandate or the KFS, fear fraud, and quit. Some go back to informal lenders.

Persona: **Sunita**, a tailor in a Bihar town who speaks Bhojpuri and needs ₹20,000 for a sewing machine.

No public data on step-by-step drop-off was found. Do not quote a drop-off percentage.

## 3. Goal

**Round 2 story:** "Apply for a ₹20,000 shop loan by speaking, and understand it before signing." Theme: Livelihoods and small business.

**Round 2 goal (due Nov 30, 11:59pm, one submission):** a judge clones the repo, runs `docker compose up` with **no keys**, and completes one loan journey by voice in Hindi or English. The main task is done by speaking; only protected steps, including the two file uploads, need touch.

Persona note: Sunita speaks Bhojpuri; the demo is in Hindi, and Bhojpuri is planned, not claimed.

**Product goal:** borrowers finish the application and understand the EMI, total cost and fees before signing.

**Not goals:** giving loan advice, deciding eligibility, real lender integration, real KYC, storing user data.

## 4. Targeted users

| User | Who | Need |
|---|---|---|
| Primary: borrower | Shopkeepers, tailors, farmers; low-cost Android; slow data | Understand and finish the form by speaking |
| Buyer: bank or lending app | Wants fewer abandoned applications | Easy widget integration, safe behaviour, KFS explained in the borrower's language |
| Evaluator: hackathon judge | Runs the repo without keys | Starts in one command, works first time |

## 5. Features

### Must have (Round 2)

| ID | Feature | Done when |
|---|---|---|
| F1 | Seven DemoLoan screens | Journey can be completed by hand on a 360px wide screen; bank statement and mandate are short simulated screens, the user picks a photo or PDF for Aadhaar and bank statement, which is never read, sent or saved |
| F1a | Loan details form filled by voice: name, business, amount, purpose, monthly income, current monthly EMIs, tenure | Every field can be filled by speaking: questions one at a time, each answer filled as given, then all read back one at a time with its box lit; yes confirms, no offers a change or a cancel |
| F2 | Sathi button and voice session | Tap starts listening after mic permission; tap again stops |
| F3 | Mode question | Sathi asks "do it for you, or guide you?"; no default; unclear answer means guide; switch anytime |
| F4 | Do it for me | Announces the exact action or the list of answers, waits for a clear yes, does only that, shows it, offers undo |
| F5 | Show me | Highlights the field and explains it; never acts |
| F6 | Protected steps | Aadhaar upload, OTP/PIN, e-sign, mandate approval and consent boxes are never automated; mic pauses on OTP |
| F7 | KFS explained aloud | EMI, total payable, interest rate and every fee read from the pack, amounts in Indian style, then a check question |
| F8 | Keyless mode | Browser speech, scripted answers, and a fixed set of phrases and numbers; a visible "demo mode" label |
| F9 | Hindi and English | Both complete the journey; user can switch |
| F10 | Safe failure | Not understood twice shows large buttons; unknown question shows the bank helpline |

### Should have (only after F1 to F10 work)

| ID | Feature |
|---|---|
| F11 | With keys: Sarvam speech and Claude understanding (planned, not built) |
| F13 | Optional live link |

### If time permits

| ID | Feature |
|---|---|
| F12 | More languages, one at a time. Each is claimed only after the full journey is tested in it |

### Later (pitch only)

Camera (point at a KFS and hear it explained), remaining scheduled languages and dialects, Android SDK, lender dashboard showing where users get stuck, on-premise or India-hosted deployment.

**Loan numbers:** any amount from ₹1,000 to ₹5,00,000 over 3, 6, 9 or 12 months, with an EMI of at most 50% of monthly income (the RBI microfinance repayment ceiling), counting the EMIs already paid: new EMI <= 50% of income minus current EMIs. The lender's fixed formula in the app works out the KFS from the pack's terms; no AI model produces a figure.

**Sample credit score:** one random score from 650 to 900 (shown on a 300 to 900 scale) per browser, shown after the loan details step as a meter with the rate and instalment, and a note that it is not from CIBIL or any bureau. The meter animates once, for about 2 seconds, as a "calculating" step. It sets the interest rate (11% from 750, 14.5% from 680, 19% below), and Sathi gives no advice on it.

**Keyless limit:** browser speech cannot reliably detect the language by itself, so keyless mode has a Hindi/English switch. Automatic detection belongs to keyed mode.

## 6. Success metrics

These are targets we set, not measured results.

| Metric | Target for the demo | How to measure |
|---|---|---|
| Fresh clone to working screen | One command, no keys | Run on a clean folder |
| Real users | A few finish the task unaided, speaking | Watch without helping |
| Journey completion | 5 of 5 test runs in each of Hindi and English | Manual test script |
| Unapproved actions | **0** | Tests: silence, noise, "no", unclear answer |
| Protected steps automated | **0** | Automated test over the journey pack |
| Reply delay (keyed mode) | Speech starts within 4 s | Timed in the browser |
| Invented numbers | **0** | Every spoken amount matches the pack |

Pilot metrics for a lender (pitch): completion rate with and without Sathi, drop-off by step, comprehension check pass rate, time to complete.
