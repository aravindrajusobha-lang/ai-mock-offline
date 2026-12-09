# IntelliMock Backend

## Overview
This repo contains the **local** backend for IntelliMock – a mock‑interview app that runs offline on a Windows laptop. It is built with Node.js (ESM), Express 5, and SQLite (better‑sqlite3).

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
| `INTELLIMOCK_HOST` | Host to bind (loopback only unless `--allow-lan`) | `127.0.0.1` |
| `INTELLIMOCK_PORT` | TCP port (0 = random for tests) | `3737` |
| `INTELLIMOCK_DATA_DIR` | Directory where the local `talkready.db` database lives | Windows: `%LOCALAPPDATA%\TalkReady` else `./data` (legacy default retained for existing data) |
| `INTELLIMOCK_STATIC_DIR` | Optional folder for static assets (served after `/api`) | (none) |
| `INTELLIMOCK_MODEL_PROVIDER` | Optional interview wording provider: `ollama` or `gemini` | `ollama` |
| `INTELLIMOCK_LOCAL_MODEL` | Installed Ollama model to use (for example, `qwen3:8b`) | First installed local model |
| `INTELLIMOCK_LOCAL_MODEL_URL` | Ollama HTTP URL; must use loopback | `http://127.0.0.1:11434` |
| `GEMINI_API_KEY` | Server-side Google Gemini API key; required when provider is `gemini` | (unset) |
| `INTELLIMOCK_GEMINI_MODEL` | Gemini model name | `gemini-2.5-flash` |

Use the `--allow-lan` CLI flag (not an environment variable) to allow non-loopback binding.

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
