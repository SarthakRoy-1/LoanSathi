# Sathi

A voice assistant inside a loan app that helps a first-time borrower apply in their own language. This is a demo: no real loan, lender or personal data.

**Status:** the demo loan journey works by touch in Hindi, English and Bengali. Sathi answers questions by voice (Chrome) or typed text and highlights the field. In "do it for me" mode it fills the loan form after a spoken yes, with undo; OTP, consent and e-sign stay with the user. All loan figures are made up.

## Run with Docker (no keys needed)

```
docker compose up --build
```

Open http://localhost:3000.

## Run without Docker

Needs Node 22.18 or newer.

```
npm ci
npm run build
npm start
```

For development use `npm run dev`. Run tests with `npm test`.
