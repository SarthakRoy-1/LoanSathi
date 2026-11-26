# Sathi

A voice assistant inside a loan app that helps a first-time borrower apply in their own language. This is a demo: no real loan, lender or personal data.

**Status:** the demo loan journey works by touch in Hindi, English and Bengali. Voice features are not built yet. All loan figures are made up.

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
