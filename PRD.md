# Sathi: Product Requirements

Background, hackathon rules and sourced statistics are in [CONTEXT.md](CONTEXT.md).

## 1. What to build (product overview)

Sathi is a voice assistant that lives inside a loan app and helps a first-time borrower finish the application in their own language. A bank or lender adds it as a widget.

For Round 2 we build:

| Part | What it is |
|---|---|
| **DemoLoan** (shown on screen as Vyapar Kiran) | A mobile-first simulated loan app with six screens: Welcome, **Loan details form**, Aadhaar e-KYC with OTP, Upload bank statement, Auto-debit mandate, Key Fact Statement (KFS) review with e-sign |
| **Sathi widget** | A floating button on every screen. Voice in, voice out, captions, field highlight, and actions after a spoken yes |
| **Journey pack** | A JSON file that is the only source of truth: screens, fields, explanations, fees, allowed actions |
| **Small server** | Serves the app and calls Sarvam and Claude when keys exist |

## 2. Problem

First-time borrowers in tier 2/3 towns and rural India can speak confidently but struggle to read English or formal Hindi loan screens. They get stuck at e-KYC, document upload, the auto-debit mandate or the KFS, fear fraud, and quit. Some go back to informal lenders.

Persona: **Sunita**, a tailor in a Bihar town who speaks Bhojpuri and needs ₹20,000 for a sewing machine.

No public data on step-by-step drop-off was found. Do not quote a drop-off percentage.

## 3. Goal

**Round 2 story:** "Apply for a ₹20,000 shop loan by speaking, and understand it before signing." Theme: Livelihoods and small business.

**Round 2 goal (due Nov 30, 11:59pm, one submission):** a judge clones the repo, runs `docker compose up` with **no keys**, and completes one loan journey by voice in Hindi, English or Bengali. The main task is done by speaking; only protected steps and the simulated upload need touch.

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
| F1 | Six DemoLoan screens | Journey can be completed by hand on a 360px wide screen; bank statement and mandate are short simulated screens |
| F1a | Loan details form filled by voice: name, business, amount, purpose, monthly income, tenure | Every field can be filled by speaking: questions one at a time, all answers read back, one yes, each read again as it is filled |
| F2 | Sathi button and voice session | Tap starts listening after mic permission; tap again stops |
| F3 | Mode question | Sathi asks "do it for you, or guide you?"; no default; unclear answer means guide; switch anytime |
| F4 | Do it for me | Announces the exact action or the list of answers, waits for a clear yes, does only that, shows it, offers undo |
| F5 | Show me | Highlights the field and explains it; never acts |
| F6 | Protected steps | OTP/PIN, e-sign, mandate approval and consent boxes are never automated; mic pauses on OTP |
| F7 | KFS explained aloud | EMI, total payable, interest rate and every fee read from the pack, amounts in Indian style, then a check question |
| F8 | Keyless mode | Browser speech, scripted answers, and a fixed set of phrases and numbers; a visible "demo mode" label |
| F9 | Hindi, English and Bengali | All three complete the journey; user can switch |
| F10 | Safe failure | Not understood twice shows large buttons; unknown question shows the bank helpline |

### Should have (only after F1 to F10 work)

| ID | Feature |
|---|---|
| F11 | With keys: Sarvam speech and Claude understanding |
| F13 | Optional live link |

### If time permits

| ID | Feature |
|---|---|
| F12 | More languages, one at a time. Each is claimed only after the full journey is tested in it |

### Later (pitch only)

Camera (point at a KFS and hear it explained), remaining scheduled languages and dialects, Android SDK, lender dashboard showing where users get stuck, on-premise or India-hosted deployment.

**Offer numbers:** amount and tenure are limited to the options listed in the journey pack, each with its own KFS. Sathi never calculates them.

**Keyless limit:** browser speech cannot reliably detect the language by itself, so keyless mode has a Hindi/English/Bengali switch. Automatic detection belongs to keyed mode.

## 6. Success metrics

These are targets we set, not measured results.

| Metric | Target for the demo | How to measure |
|---|---|---|
| Fresh clone to working screen | One command, no keys | Run on a clean folder |
| Real users | A few finish the task unaided, speaking | Watch without helping |
| Journey completion | 5 of 5 test runs in each of Hindi, English and Bengali | Manual test script |
| Unapproved actions | **0** | Tests: silence, noise, "no", unclear answer |
| Protected steps automated | **0** | Automated test over the journey pack |
| Reply delay (keyed mode) | Speech starts within 4 s | Timed in the browser |
| Invented numbers | **0** | Every spoken amount matches the pack |

Pilot metrics for a lender (pitch): completion rate with and without Sathi, drop-off by step, comprehension check pass rate, time to complete.
