# Sathi: apply for a loan by speaking

Sathi is a voice assistant inside a lender's mobile site. It helps a first-time borrower, such as a tailor or a shopkeeper, apply in Hindi or English and understand the loan before signing.

Built for **India Runs on Voice** (Scaler × Wispr Flow). The lender shown, **Kiranpath Bank**, is made up: no loan, identity check or e-sign is real. The loan form is not saved; only a demo loan's amount, period and rate are kept once you e-sign it. Sign-up details and demo payments are kept in a demo database (use made-up details only; passwords are stored as hashes); your browser keeps a made-up credit score and a note that you have seen the walkthrough.

## Run it (no keys needed)

```
docker compose up --build
```

Open http://localhost:3000 in Chrome. Voice needs Chrome, a microphone and internet.

Without Docker (Node 22.18 or newer): `npm ci`, `npm run build`, `npm start`.

## Try it in 2 minutes

Use Chrome with the microphone on. No microphone? Type the same lines in Sathi's box.

1. Choose **English** or **हिन्दी**, create an account with **made-up** details (on the static live link, press the sample button instead), finish or skip the walkthrough, tap **Sathi**, then **Do it for me** and say "yes".
2. Tap **Use Sample Aadhar card** yourself, then say "ok" to continue.
3. Answer the way people really talk:

| Sathi asks about | Say in English | Or in Hindi |
|---|---|---|
| Name | "umm my name is uh Sunita" | "अरे मेरा नाम ना सुनीता है" |
| Work | "I do a small tailoring work" | "मैं घर पर सिलाई का काम करती हूँ" |
| Monthly income | "ten thousand no no twelve thousand" | "महीने में लगभग पंद्रह पंद्रह हज़ार" |
| Current instalments | "none" | "कोई नहीं" |
| Loan amount | "around twenty thousand" | "बीस हज़ार के आसपास" |
| Purpose | "I want to buy a new sewing machine" | "पुरानी मशीन ख़राब हो गई तो नई सिलाई मशीन लेनी है" |
| Repay over | "six months" | "छह महीने" |

4. Watch each box light up as the answers are read back, then say "yes". Say "yes" again to press Continue.
5. See the sample credit score and instalment. Sathi will not press **Use demo OTP**: that step is yours.

## Live copy

**https://loan-sathi-prototype.vercel.app** (open in Chrome; no keys; it shows the last version pushed to `main`, and a static host has no accounts).

`vercel.json` builds the same app as static files on Vercel with the same security headers. The Docker setup above stays the reference.

## View it as a phone

- **On a computer:** open the address in Chrome. The site is a phone-width column. In DevTools (F12), device mode (Ctrl+Shift+M) shows exact phone sizes.
- **On an Android phone over USB:** turn on USB debugging on the phone, connect it, open `chrome://inspect/#devices` on the computer, choose **Port forwarding**, add `3000` → `localhost:3000`, then open http://localhost:3000 in Chrome on the phone. The microphone works because the address is `localhost`.

## The app

The home page is a sample bank app (account, loans, cards, deposits, score, help and profile). Every account figure is made up and no money moves: you can send to saved sample payees, keep the demo loan you e-sign, with its repayment schedule, and pay its instalments or pay it off, pay sample bills of every kind, choose auto-pay (saved only, nothing is paid automatically), pay a sample credit card, redeem reward points, set card limits, block a card, open a sample deposit and switch sample card controls, order a cheque book, raise a sample complaint and download the statement, all kept in a SQLite database (`docker compose down -v` starts it afresh; on the static live link they reset on reload). On these pages Sathi (keyless, in Hindi and English) opens the page you ask for, reads out figures and lights up the button, but never moves money or changes a card: you press it. The full voice journey is the business loan.

## Try this

When the app opens, choose a language and create an account with made-up details (or sign in); a short walkthrough follows. Icons are Phosphor (duotone) and the 3D pictures are Microsoft Fluent Emoji, both MIT licensed.

1. Tap **Sathi**, choose **Do it for me**, and say **yes** to start.
2. **Sample Aadhaar:** press **Use Sample Aadhar card** yourself. No file is asked for. Sathi then offers Continue.
3. **Loan details:** say "My name is Sunita and I need 20,000 rupees for a sewing machine", then answer the other questions. "None" means no current EMIs. Each box fills as you speak.
4. At the end Sathi reads each answer back, lighting up its box. Say **yes** to confirm, or **no**, then **change** or **cancel**.
5. **e-KYC:** press **Use demo OTP** yourself. Sathi will refuse to do it.
6. **Bank statement:** press **Use Sample bank statement** yourself. **Auto-debit:** tick and approve yourself.
7. **Key Fact Statement:** answer the question about the monthly instalment, then tick and e-sign yourself.

If a name is written wrong, say **spelling** and give it one letter at a time.

Typing in the panel works the same way as speaking.

## How it works

| Part | Job |
|---|---|
| `web/public/journey.json` | The only source of screens, wording, phrases and loan figures |
| `web/src/journey.ts`, `score.ts` | Checks the journey pack, works out loan figures, makes the sample score |
| `web/src/sathi/widget.ts` | The floating button and voice toolbar |
| `web/src/sathi/session.ts` | The conversation: questions, read-back, confirmation |
| `web/src/sathi/plain.ts` | Cleans up hesitant speech: fillers, stutters, self-corrections, the answer inside a long sentence |
| `web/src/sathi/statement.ts`, `capture.ts`, `numbers.ts` | Pull values out of speech, including Indian number words |
| `web/src/sathi/brain.ts` | Answers questions from the journey pack |
| `web/src/sathi/guard.ts`, `confirm.ts` | The safety gate and yes/no matching |
| `web/src/sathi/speech.ts` | The browser's speech recognition and voices |
| `server/` | A small static server |

This version uses fixed rules, not an AI model, so it is predictable and free to run.

## Safety rules

- Sathi never presses a sample-document or demo-OTP button, enters an OTP or PIN, ticks consent, approves auto-debit or e-signs.
- No button is pressed without a yes. Form answers are filled and shown as you give them, read back box by box at the end, and removed if you cancel. Silence or an unclear reply presses nothing.
- No AI model invents a loan figure. A fixed formula uses the terms in `journey.json`: a yearly rate set by the sample credit score (11% from 750, 14.5% from 680, 19% below) on the reducing balance, a 2% fee plus 18% GST, and an instalment of at most 50% of monthly income, up to ₹5,00,000. The 50% follows the RBI ceiling on repayments for microfinance households; the EMIs you already pay are asked for and come out of that 50%.
- After the loan details step, the next screen shows a credit score meter with the rate, instalment and total, and Sathi says the rate and instalment. The score is a random **sample** between 650 and 900, not fetched from CIBIL or any bureau. It is made once per browser, kept in `localStorage` (beside a "walkthrough seen" note, the only things stored), and sets the interest rate, which changes the instalment, the total and the loan limit.

## Tested, and not yet

- Automated tests (`npm test`) cover the safety gate, yes/no words, numbers, form filling in both languages and the speech wrapper.
- Journeys have been run with typed text in Chrome at phone size.
- **Not yet tested:** a full journey by real voice in each language, and any real Android phone.
- Spoken Hindi needs a Hindi voice on the device. Without one, Sathi shows the text. Other Indian languages are planned.
- Hindi wording has not been checked by a native speaker.
- Hesitant speech is handled for common patterns only, by fixed rules; free speech would need a language model, which is not built.
- Hinglish typed in Roman letters is not understood yet.
- To recognise speech, the browser may send audio to Google.
