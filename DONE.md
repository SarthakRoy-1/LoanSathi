# Sathi: what the prototype does (as of 2026-12-10)

Sathi is a voice helper that a bank adds to its own website. Live: https://sathi-voice.vercel.app, with demo banks Kiranpath, Zorona, Dharia, Jivani and Samora (all made up).

## For the customer

- Talks and listens in Hindi, English and other Indian languages (Sarvam); typed questions work too
- Understands what was meant, not only exact words (Claude Haiku 5.5 picks from the bank's own list)
- Opens pages, reads figures, lights the button to press, and carries on after it is pressed
- Guides through a form or fills it, reads everything back, and says when a job is done
- Spoken helpers: repeat, slower, stop, wait, go back, start again, change language, help
- Spoken walkthrough with arrow and highlight for a new customer
- Optional voice recognition: up to two named voices, kept on the device
- Mic colours: green you can speak, orange Sathi is speaking (tap to interrupt), red off
- Minimise, side panel, drag, chat history until sign-out
- A "Sathi settings" section in each bank's settings page

## For the bank

- Admin site: add a bank, pairing code, pack upload, per-bank settings, activity log
- One script tag and a small server connector; the bank works fully without Sathi

## Safety

- Never presses a button, moves money, enters a PIN, OTP or password, ticks consent or e-signs
- Closes the microphone on password boxes and on-screen PIN pads
- An unrecognised voice sends the customer back to the bank's own sign-in
- Keys stay on the server; rate limits and a daily cap per bank

## Checked, and not checked

- Automated tests pass (see `npm test`); each demo bank has its own checks
- Checked in browsers with typed input and stand-in or computer voices; some features on the live Zorona
- Load test: 1000 users on a local copy with a fake AI, no server errors; not run against the live site
- Not checked: real people speaking, a phone with the latest changes, noisy rooms, recorded playback against voice recognition, `docker compose up` on this laptop
