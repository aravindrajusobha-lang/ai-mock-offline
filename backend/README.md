# TalkReady Backend

## Overview
This repo contains the **local** backend for TalkReady – a mock‑interview app that runs offline on a Windows laptop. It is built with Node.js (ESM), Express 5, and SQLite (better‑sqlite3).

## Prerequisites
- Node.js **>=24** (LTS)
- Windows PowerShell (all npm scripts are PowerShell‑compatible)

## Quick start (development)
```powershell
cd backend
npm install
npm run dev   # watches for changes and restarts automatically
```
The server will listen on `127.0.0.1:3737` by default.

## Production
```powershell
npm start   # runs src/server.js without watch
```
Use the `--open` flag to automatically open the default browser after the server starts:
```powershell
npm start -- --open
```

## Environment variables
| Variable | Description | Default |
|----------|-------------|---------|
| `TALKREADY_HOST` | Host to bind (loopback only unless `--allow-lan`) | `127.0.0.1` |
| `TALKREADY_PORT` | TCP port (0 = random for tests) | `3737` |
| `TALKREADY_DATA_DIR` | Directory where `talkready.db` lives | Windows: `%LOCALAPPDATA%\TalkReady` else `./data` |
| `TALKREADY_STATIC_DIR` | Optional folder for static assets (served after `/api`) | (none) |
| `TALKREADY_ALLOW_LAN` | Set via `--allow-lan` CLI flag to bind non‑loopback hosts | `false` |
| `OPENAI_API_KEY` | Server-side key used to generate spoken interview questions | (optional) |
| `RESEND_API_KEY` | Server-side Resend API key for password reset emails | (not configured) |
| `TALKREADY_EMAIL_FROM` | Verified sender address used for password reset emails | (not configured) |
| `TALKREADY_FRONTEND_URL` | Frontend origin used to build password reset links | `http://localhost:5173` |

Password recovery requires a Resend API key and a sender address verified with Resend. Keep the key on the backend, set the frontend origin to the address where users open TalkReady, and restart the backend after configuration. Reset links expire after 30 minutes and can only be used once; resetting a password signs out all active sessions. Recovery requests do not reveal whether an email address has an account.

When `OPENAI_API_KEY` is configured:
- `POST /api/ai/audio/speech` accepts `{ "text": "..." }` and returns MP3 audio for the interview question.
- `POST /api/ai/files/prepare` accepts a multipart `file` field (PDF, DOCX, TXT, Markdown, PNG, JPG/JPEG, WEBP, or GIF; up to 20 MB), extracts study text, and prepares questions.

The key must only be configured in the backend environment; it is not exposed to the frontend.

## Scripts
- `npm start` – run production server
- `npm run dev` – start server with `node --watch`
- `npm test` – run unit/integration tests (node:test)
- `npm run admin:create` – create or promote an admin user (CLI)
- `npm run smoke` – end‑to‑end smoke test script
- `npm run verify:offline` – print offline checklist and run smoke test

## Folder layout
```
backend/
  src/               # application source
    app.js           # Express app factory
    server.js        # entry point (listens, prints JSON)
    config.js        # env loading & paths
    db/              # SQLite wrapper & migrations
      index.js
      migrate.js
      seed.js
    middleware/      # security & error handling
      auth.js
      hostGuard.js
      originGuard.js
      rateLimit.js
      errors.js
    routes/          # API routers
      health.js
      auth.js
      admin.js
      notes.js
      topics.js
      interviews.js
      reports.js
    services/        # business logic
      passwords.js
      sessions.js
      noteImport.js
      questionGenerator.js
      interviewEngine.js
      scoring.js
      feedback.js
    repos/           # thin data‑access layers
      users.js
      notes.js
      topics.js
      questions.js
      interviews.js
      reports.js
    nlp/             # simple NLP helpers
      stopwords.js
      stemmer.js
      patterns.js
  migrations/001_init.sql
  seed/               # built‑in note sets (populated by db/seed.js)
  scripts/create-admin.js
  scripts/smoke.mjs
  tests/helpers/server.js
  tests/helpers/noNetwork.js
  tests/**/*.test.js   # test suite (node:test)
  docs/plan.md
  docs/api.md
  docs/scoring.md
  docs/offline-check.md
  docs/api-examples.http
  docs/TalkReady.postman_collection.json
```

---

For detailed design decisions, see **`docs/plan.md`**.
