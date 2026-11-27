# Sathi: apply for a loan by speaking

Sathi is a voice assistant inside a lender's mobile site. It helps a first-time borrower, such as a tailor or a shopkeeper, apply in Hindi, English or Bengali and understand the loan before signing.

Built for **India Runs on Voice** (Scaler × Wispr Flow). The lender shown, **Vyapar Kiran**, is made up: no loan, identity check or e-sign is real, and nothing is saved.

## Run it (no keys needed)

```
docker compose up --build
```

Open http://localhost:3000 in Chrome. Voice needs Chrome, a microphone and internet.

Without Docker (Node 22.18 or newer): `npm ci`, `npm run build`, `npm start`.

## View it as a phone

- **On a computer:** open the address in Chrome. The site is a phone-width column. In DevTools (F12), device mode (Ctrl+Shift+M) shows exact phone sizes.
- **On an Android phone over USB:** turn on USB debugging on the phone, connect it, open `chrome://inspect/#devices` on the computer, choose **Port forwarding**, add `3000` → `localhost:3000`, then open http://localhost:3000 in Chrome on the phone. The microphone works because the address is `localhost`.

## Try this

1. Tap **Sathi**, choose **Do it for me**, and say **yes** to start.
2. Say: "My name is Sunita and I need 20,000 rupees for a sewing machine."
3. Answer the remaining questions. Sathi reads everything back and fills it only after a **yes**.
4. Enter any 6 digits as the OTP yourself. Sathi will refuse to do it.
5. On the Key Fact Statement, answer the question about the monthly instalment.

Typing in the panel works the same way as speaking.

## How it works

| Part | Job |
|---|---|
| `web/public/journey.json` | The only source of screens, wording, phrases and loan figures |
| `web/src/sathi/session.ts` | The conversation: questions, read-back, confirmation |
| `web/src/sathi/statement.ts`, `capture.ts`, `numbers.ts` | Pull values out of speech, including Indian number words |
| `web/src/sathi/guard.ts`, `confirm.ts` | The safety gate and yes/no matching |
| `web/src/sathi/speech.ts` | The browser's speech recognition and voices |
| `server/` | A small static server |

This version uses fixed rules, not an AI model, so it is predictable and free to run.

## Safety rules

- Sathi never enters an OTP or PIN, ticks consent, approves auto-debit or e-signs.
- Nothing is filled or pressed without a yes. One yes may fill several answers, only after all are read out and shown. Silence or an unclear reply changes nothing.
- It never invents or calculates a loan figure.

## Tested, and not yet

- Automated tests (`npm test`) cover the safety gate, yes/no words, numbers, form filling in three languages and the speech wrapper.
- Journeys have been run with typed text in Chrome at phone size.
- **Not yet tested:** a full journey by real voice in each language, and any real Android phone.
- Spoken Bengali needs a Bengali voice on the device. Without one, Sathi shows the text.
- Hindi and Bengali wording has not been checked by a native speaker.
- Hinglish typed in Roman letters is not understood yet.
- To recognise speech, the browser may send audio to Google.
