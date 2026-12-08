# Prompt for the partner's Claude (the Bank Studio / bank-site engine)

Copy everything below the line into the Claude that works on the engine, in the engine's folder. Send the answer back as one file (`ENGINE-CONTEXT.md`) together with the zip of the engine.

---

I need a context document about this engine, written for another engineer (and their AI) who has never seen it. They will review the engine and change it. They run Sathi, a voice helper that bank websites load as one script. Sathi must work on every bank site this engine makes, so I need facts from the code, not guesses. Read the actual code before you answer. If something is not in the code, say "not present"; do not invent. Write `ENGINE-CONTEXT.md` with the sections below. Do not include keys, passwords, tokens, pairing codes or any `.env` values; names of variables only.

## 1. What it is
- One paragraph: what the engine makes, who uses it (a person in a UI, or a command), and what comes out (a folder, a static site, a server app, a zip).
- Folder map of the repo: each top-level folder and what it holds, and the 10 most important files with one line each.
- How to install, run, build and test it (exact commands), Node/other versions, and any dependency that needs a key or a network.

## 2. How a bank site is made
- The input: what describes one bank (a config file, form, prompt, seed number?). Show the schema or one real example with every field and what it does.
- How "different from every other bank" works: which things vary (layout, colours, fonts, page set, navigation, wording, icons, language) and how (templates, randomness, a seed, an AI call). Is the same input always the same output? Can two banks come out the same?
- The generation pipeline in order, from input to finished site, naming the files that do each step.
- What a generated site contains: list the pages, the navigation (top bar, side bar, bottom tab bar on phones?), and the demo features (accounts, transfers, bills, deposits, cards, loans, statements, sign-up, sign-in).
- Where the demo data lives (database, local storage, JSON) and how a generated site is hosted (Vercel? static? serverless functions? database?).

## 3. How each generated site is built (front end)
- The framework or lack of one, the build tool, the router (hash or paths), how pages are drawn, how the language is switched (Hindi/English? more?), and where the page language is set (`<html lang>`).
- Every place a **button, link, input or figure** is created, so the elements Sathi points at or reads can be found. Say whether elements get stable `id`s, and how ids are made (fixed, from a slug, random per build?). If ids can change between builds or between two banks, say so clearly: Sathi needs stable selectors.
- How amounts are shown and typed (currency format, digit grouping, decimals, Devanagari digits).
- Anything fixed along the bottom or top of the screen (tab bar, cookie bar, chat button), with its CSS position and height.
- Content-Security-Policy and other response headers the sites send (give the exact policy and where it is set).

## 4. How it already talks to Sathi (if at all)
Search the code for: `sathi`, `SATHI_`, `/api/sathi`, `pageToken`, `data-token`, `journey.json`, `pack`. Report every hit with file and line, and explain it. Then answer:
- Does a generated site have a server that can ask Sathi for a page token (`POST {SATHI_URL}/api/sathi/pair`, then `/api/sathi/token` with an HMAC-signed body), and keep the key it gets? Where is the key stored?
- Which environment variables does it read (`SATHI_URL`, `SATHI_SITE_ID`, `SATHI_PAIRING_CODE`, `PUBLIC_ORIGIN`)? Is `PUBLIC_ORIGIN` set per bank, and is it exactly the site's own address (scheme, host, port, no trailing slash)?
- How long does it cache a page token, and how close to expiry does it still hand one to a page? (A token lasts 15 minutes. It must not hand out one with under 2.5 minutes left.)
- Where does the sign-in happen, and does Sathi's script load only after sign-in (not on the sign-in or sign-up screens)?
- What does the site do if Sathi is down or the key is wrong (must run normally without it)?

## 5. The "pack" Sathi needs for each bank
Sathi reads one JSON file per bank (a "journey pack"). Its `site` section lists the pages (id, title in Hindi and English, `path` such as `#bills`, spoken phrases), the figures it may read aloud (CSS selector, label, page, phrases), the buttons it may light (selector, label, page, phrases), optional Q&A and optional forms. Also `ui` strings, `bankVoice` phrases, `commands`, and `terms` for loan figures.
- Does the engine **generate this pack per bank** automatically from the site it builds? If not, how is it made today (by hand?)
- If it generates it: show the code, and say how it guarantees every selector in the pack exists on the built page (a test would be ideal). If not: describe how that could be done from the engine's own page model.
- Where do the loan, deposit, bill and payee figures in the pack come from, and are they the same numbers the site shows?

## 6. Quality and risks (be honest)
List what you know is weak, unfinished or untested: broken or placeholder pages, `href="#"` links that do not do anything, inputs that drop decimals or reject digits, pages that are not reachable on a phone, missing labels or alt text, colours with poor contrast, anything that only works on desktop, anything that is slow. Give each a file and line.
- Tests: what is covered, what is not, and the command and result of running them now.
- Security: how passwords are stored, how sessions work, rate limits, input validation, what is public.
- Phone layout: tested at 375 px wide? Where does it break?

## 7. Sample outputs
- Generate (or describe how to generate) 3 different banks and list for each: name, address it would run at, page list, navigation style, colours/fonts, and the first 20 lines of its pack if one exists.
- Say how long one generation takes and how big the output is.

## 8. What I need to change, and how to do it safely
- The 10 places most likely to need edits to make every generated bank work with Sathi (connector, headers, ids, pack generation, bottom bar, inputs, language attribute), each with file and line.
- What would break if I change each one, and which test would catch it.
- A short "do not change without asking" list.

## Rules for your answer
- Quote file paths and line numbers for every claim. Prefer real code snippets (short) over descriptions.
- Mark each statement **verified** (you read the code or ran it) or **assumed**.
- Keep it under 6,000 words; use tables where they help. No marketing language.
- At the end, list the exact commands to run the engine and one generated bank locally, and the URL it serves.
