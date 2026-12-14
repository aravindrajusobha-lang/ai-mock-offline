# IntelliMock Backend

## Overview
This repo contains the local backend for IntelliMock – a mock-interview app that runs offline on a Windows laptop. It is built with Node.js (ESM), Express 5, and SQLite (better-sqlite3). The optional career library uses MongoDB Atlas through Mongoose; existing local users, notes, and interview APIs remain SQLite-backed.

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
| `INTELLIMOCK_DATA_DIR` | Directory where the local `talkready.db` database lives | Windows: `%LOCALAPPDATA%\TalkReady` else `./data` |
| `INTELLIMOCK_STATIC_DIR` (`TALKREADY_STATIC_DIR` legacy alias) | Optional folder for static assets (served after `/api`) | (none) |
| `INTELLIMOCK_MODEL_PROVIDER` | Provider for optional interviewer wording and live hero chat: `ollama` or `gemini` | `ollama` |
| `INTELLIMOCK_LOCAL_MODEL` | Installed Ollama model to use (for example, `qwen3:8b`) | First installed local model |
| `INTELLIMOCK_LOCAL_MODEL_URL` | Ollama HTTP URL; must use loopback | `http://127.0.0.1:11434` |
| `GEMINI_API_KEY` | Server-side Google Gemini API key; required when provider is `gemini` | (unset) |
| `INTELLIMOCK_GEMINI_MODEL` | Gemini model name | `gemini-2.5-flash` |
| `OPENAI_API_KEY` | Server-side key used to generate spoken interview questions | (optional) |
| `RESEND_API_KEY` | Server-side Resend API key for password reset emails | (not configured) |
| `TALKREADY_EMAIL_FROM` | Verified sender address used for password reset emails | (not configured) |
| `TALKREADY_FRONTEND_URL` | Frontend origin used to build password reset links | `http://localhost:5173` |
| `MONGODB_URI` | MongoDB Atlas connection URI for career-library data and sessions | (not configured; library routes return 503) |
| `INTELLIMOCK_JWT_SECRET` | 32-byte-or-longer signing secret for JWT access tokens; required in production | (unset; development retains legacy opaque tokens) |

Password recovery supports both a saved recovery code and one-time email reset links. Email links require a Resend API key and a verified sender address. Keep the key on the backend, set the frontend origin to the address where users open TalkReady, and restart the backend after configuration. Reset links expire after 30 minutes and can only be used once; resetting a password signs out all active sessions. Recovery requests do not reveal whether an email address has an account.

## Interview preparation portal

The portal uses the existing SQLite database and Express API; it does not
replace the local account/session store or require PostgreSQL/Prisma. Its
migrations are applied at startup, and an empty catalog is seeded automatically.
For administrator setup and the complete catalog, assessment, progress,
saved-question, and mock-interview API reference, see
[the interview portal API guide](docs/interview-portal-api.md).

Production deployments must set `INTELLIMOCK_JWT_SECRET` to a random secret of
at least 32 bytes. Development can continue using database-backed opaque
sessions when this variable is unset. `INTELLIMOCK_ADMIN_EMAIL`,
`INTELLIMOCK_ADMIN_PASSWORD`, and optionally `INTELLIMOCK_ADMIN_NAME` configure
the `seed:portal` and `admin:create` scripts; existing account passwords are not
reset by these scripts.

## Live interview in the landing page

The hero's Interview room uses `POST /api/interview/chat` (SSE) and
`POST /api/interview/summary`. It calls the configured model from the backend;
the browser never receives an LLM API key. Each practice domain has five
built-in questions that guide the interview. Keep Ollama running with the model
named by `INTELLIMOCK_LOCAL_MODEL`, or configure Gemini before starting:

```powershell
Copy-Item .env.example .env
# In backend\.env set:
# INTELLIMOCK_MODEL_PROVIDER=gemini
# GEMINI_API_KEY=your_server_side_key
npm run dev
```

The frontend uses the Vite `/api` proxy to the backend on port `3737` by default.
Set `TALKREADY_FRONTEND_URL` to the frontend origin if it differs from
`http://localhost:5173`; the backend applies origin checks and rate limits to
the public live-interview routes.

Use the `--allow-lan` CLI flag (not an environment variable) to allow non-loopback binding.

## Scripts
- `npm start` – run production server
- `npm run dev` – start server with `node --watch`
- `npm test` – run unit/integration tests (node:test)
- `npm run admin:create` – create or promote an admin user (CLI)
- `npm run seed:career-library` – idempotently seed the MongoDB career library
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
      mongo.js       # optional MongoDB Atlas connection
    models/          # Mongoose career-library/session/report models
      careerLibrary.js
    data/
      careerLibrarySeed.js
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
      liveInterview.js # public streamed landing-page interview and summary
      admin.js
      notes.js
      topics.js
      interviews.js
      careerLibrary.js
      careerInterviews.js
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
  migrations/002_interview_portal.sql
  seed/               # built‑in note sets (populated by db/seed.js)
  scripts/create-admin.js
  scripts/seed-career-library.js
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
