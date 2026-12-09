# IntelliMock

## Repository map

```text
ai-mock-offline/
  aiservice/       Node.js AI domain modules, Express router adapter, and tests
  backend/         Express application, SQLite schema, and backend documentation
  frontend/        React application
  README.md        repository entry point
```

IntelliMock is a local-first mock interview application. The AI service stays separated from the application backend so its logic can be tested independently. The backend owns HTTP lifecycle, authentication, and persistence; the AI service accepts input and returns computed results. The current database schema is SQLite.

## Run AI service tests

```powershell
cd aiservice
npm test
```

See [frontend/README.md](frontend/README.md) for the web app, [aiservice/README.md](aiservice/README.md) for its modules and offline/model setup, and [backend/README.md](backend/README.md) for backend setup.
