# IntelliMock Frontend

IntelliMock is a local-first React application. Vite bundles all frontend assets;
the browser calls the local Express backend through relative `/api/...` paths.
No CDN, hosted font, analytics, or external runtime API is used.

## Install

```powershell
cd frontend
npm install
```

Install dependencies once while connected. The build output is self-contained
and can then run with Wi-Fi off, as long as the local IntelliMock backend is
running.

## Development

The Vite dev server proxies `/api` to `http://127.0.0.1:3737` by default:

```powershell
npm run dev
```

To use a different local backend address:

```powershell
$env:INTELLIMOCK_BACKEND_URL = "http://127.0.0.1:3737"
npm run dev
```

The landing-page Interview room starts with Frontend/Fresher/Technical defaults.
Choose another role, level, or mode before starting if desired. Its live chat
uses the backend model provider; configure Gemini or a running local Ollama
model in `backend\.env` as described in [backend setup](../backend/README.md).
The hero's **Start free interview** button focuses the room and starts the
default selection. Voice answers use browser SpeechRecognition when available;
typed answers work in all supported browsers.

## Offline interviewer voice

Interview questions use the browser's built-in Speech Synthesis API. The app
selects an installed English voice marked as a local system voice; it does not
call a hosted TTS service and does not download speech packages. Playback starts
when a question appears, and the question card provides replay, pause, resume,
and stop controls. If no offline English voice is available, the question
remains readable and the voice controls explain how to fix it.

On Windows, install an English voice before disconnecting:

1. Open **Settings > Time & language > Speech**.
2. Under **Manage voices**, choose **Add voices** and install an English voice.
3. Keep the computer online until the voice installation completes.
4. Open the interview on `http://localhost` or `http://127.0.0.1` and confirm
   the question speaks before turning off Wi-Fi.

Other operating systems need an English system voice installed and available to
the browser. Voice names and naturalness depend on the operating system. There
are no additional npm or Python packages to install for TTS.

### VS Code terminal steps

Open two integrated terminals at the repository root in VS Code. In the first,
start the backend:

```powershell
cd backend
npm install
npm run dev
```

In the second, start the frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open the localhost URL printed by Vite, sign in, and start an interview. To
verify the production frontend build:

```powershell
cd frontend
npm run build
```

The local backend still needs to be running for interview questions and answers
to load. Disconnecting from the internet does not make remote AI/backend
services offline; this voice feature itself only uses the installed local
system voice.

The existing **Answer by voice** input uses browser speech recognition, which
may use an online service. Browser availability does not prove offline
recognition support. The UI warns about this; use typed answers for a
predictably offline response unless offline recognition has been verified for
the specific browser and operating system.

## Production build and preview

```powershell
npm run build
npm run preview
```

Vite writes the production site to `frontend\dist`. The configured relative
asset base (`./`) allows Express to serve the build from its static directory.

## Serve `dist` from Express

Build the frontend, then start the backend with `INTELLIMOCK_STATIC_DIR` pointing
to the generated folder:

```powershell
cd frontend
npm run build
cd ..\backend
$env:INTELLIMOCK_STATIC_DIR = (Resolve-Path ..\frontend\dist).Path
npm start
```

Express serves the frontend after its `/api` routes, including the SPA fallback
for direct navigation to IntelliMock routes.

## Manual testing checklist

- [ ] On the landing page, select each role/level/mode, start the live room,
      submit five answers, confirm streamed feedback and the summary card, then
      start a new session. Check refresh recovery, offline retry, light/dark
      themes, keyboard input, and voice input in a supported browser.
- [ ] With Wi-Fi off and the local backend running, sign in, open notes, start
      and finish a practice session, and load its report.
- [ ] Logged-out users are redirected to `/login`; non-admin users cannot open
      `/admin`; admin users can view the user count.
- [ ] Import pasted notes; confirm the preview uses counts returned by the
      backend and the library refreshes.
- [ ] Import a `.txt` file and a `.md` file.
- [ ] Try empty pasted text, an empty file, and an unsupported file extension;
      confirm each is rejected with a clear message.
- [ ] In an interview, submit an answer, request each hint level, skip, finish,
      and rapidly activate submit to confirm requests are not duplicated.
- [ ] With an offline English system voice installed and internet disconnected,
      confirm each new question is spoken, replay/pause/resume/stop work, and
      changing questions cancels the previous speech.
- [ ] Remove or disable offline English voices and confirm the question remains
      readable while the audio controls report that no local voice is available.
- [ ] Confirm voice-answer status shows when the microphone is listening and
      warns that browser speech recognition may require an online service.
- [ ] Confirm report score and coaching feedback match the backend response.
- [ ] Check history, progress values, preference persistence, and the
      confirmation prompt for deleting all data.
- [ ] Resize to a narrow window and navigate the forms, cards, and interview
      controls using only the keyboard.
