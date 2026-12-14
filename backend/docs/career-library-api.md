# Career Library and Interview API

The existing offline application remains backed by SQLite for users, notes, and
its current interview endpoints. The career library, books, questions, new
interview sessions, and reports use MongoDB through Mongoose. MongoDB user IDs
are stored as strings referring to the existing SQLite user IDs; this avoids a
second user store.

## Configuration and seeding

Set these values in `backend/.env`:

```dotenv
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>
INTELLIMOCK_JWT_SECRET=<random-secret-of-at-least-32-bytes>
```

Generate a signing secret locally with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Production startup requires `INTELLIMOCK_JWT_SECRET`. In development, when it
is unset, existing login flows continue to issue legacy opaque session tokens.
Legacy sessions remain accepted after JWTs are enabled. Mongo-dependent routes
return `503 CAREER_LIBRARY_UNAVAILABLE` until `MONGODB_URI` is configured and
the server is restarted. Existing SQLite-backed endpoints continue working.

Seed or refresh the ten domains, fifty roles, books, role-specific questions,
and shared modules. The script upserts records by stable slugs/seed keys, so it
can be run repeatedly:

```powershell
cd backend
npm run seed:career-library
```

### Seeded role hierarchy

| Domain | Job roles |
|---|---|
| Software Development | Software Engineer; Frontend Developer; Backend Developer; Full-Stack Developer; Mobile App Developer |
| Programming & Languages | Python Developer; Java Developer; JavaScript and TypeScript Developer; C and C++ Developer; Go Developer |
| Data & Analytics | Data Analyst; Data Scientist; Data Engineer; Business Intelligence Analyst; Analytics Engineer |
| Artificial Intelligence & Machine Learning | Machine Learning Engineer; AI Engineer; NLP Engineer; Computer Vision Engineer; MLOps Engineer |
| Software Testing & Quality Assurance | QA Engineer; Test Automation Engineer; Manual Test Engineer; Performance Test Engineer; Software Development Engineer in Test |
| Cloud Computing & DevOps | Cloud Engineer; DevOps Engineer; Site Reliability Engineer; Platform Engineer; Cloud Architect |
| Cybersecurity & Networking | Cybersecurity Analyst; Security Engineer; Penetration Tester; Network Engineer; Security Operations Center Analyst |
| Database & Infrastructure | Database Administrator; Database Engineer; Cloud Database Engineer; Systems Administrator; Infrastructure Engineer |
| UI/UX & Product Design | UX Designer; UI Designer; Product Designer; UX Researcher; Design Systems Designer |
| Enterprise & Business IT | Business Analyst; IT Support Specialist; Systems Analyst; ERP Consultant; Solutions Architect |

Each role receives a five-chapter interview book and fifteen role-specific
questions (five each at beginner, intermediate, and advanced difficulty).
Six shared interview modules—HR, behavioral, self-introduction, communication,
resume-based, and project explanation—are stored once and reused across roles.

## Authentication and authorization

Send the access token returned by the existing register/login endpoints:

```http
Authorization: Bearer <token>
```

Read-only library endpoints are public. Domain, role, and question create/update/
delete endpoints require an authenticated SQLite user with `role: "admin"`.
Career interview sessions and reports require authentication and are always
scoped to the requesting user.

## Pagination and filtering

List endpoints accept `page` (default `1`) and `limit` (default `20`, maximum
`100`). Search uses `q`; list responses include:

```json
{
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 50,
    "totalPages": 3
  }
}
```

## Domains

- `GET /api/domains?page=1&limit=20&q=software`
- `GET /api/domains/:slug`
- `GET /api/domains/:domainId/roles?page=1&limit=20&difficulty=intermediate`
- `POST /api/domains`
- `PUT /api/domains/:id`
- `DELETE /api/domains/:id`

Create/update example (admin):

```json
{
  "name": "Healthcare Technology",
  "slug": "healthcare-technology",
  "description": "Technology roles supporting healthcare services.",
  "icon": "heart-pulse",
  "image": "",
  "displayOrder": 11
}
```

Domain deletion is a soft delete (`status: "inactive"`); it is rejected while
active roles remain in the domain.

## Job roles

- `GET /api/roles?page=1&limit=20&q=developer&domainId=<ObjectId>&difficulty=advanced`
- `GET /api/roles/:slug`
- `GET /api/domains/:domainId/roles`
- `POST /api/roles`
- `PUT /api/roles/:id`
- `DELETE /api/roles/:id`

Create example (admin):

```json
{
  "domainId": "507f1f77bcf86cd799439011",
  "roleName": "Backend Developer",
  "slug": "backend-developer",
  "description": "Design and operate reliable backend services.",
  "requiredSkills": ["API design", "databases", "security"],
  "experienceLevel": "intermediate",
  "difficultyLevels": ["beginner", "intermediate", "advanced"],
  "displayOrder": 3
}
```

Role deletion is a soft delete. Creating a role also creates an empty
five-chapter interview book. `subRoleCount` is maintained as active roles are
created, moved, or deactivated.

## Interview books and questions

- `GET /api/interview-books/:roleSlug`
- `GET /api/interview-books/:roleSlug/chapters`
- `GET /api/interview-books/:roleSlug/chapters/:chapterId`
- `GET /api/questions/:roleSlug?page=1&limit=20&difficulty=beginner&questionType=technical`
- `GET /api/questions/:roleSlug/:chapterId?difficulty=advanced`
- `POST /api/questions`
- `PUT /api/questions/:id`
- `DELETE /api/questions/:id`

Supported difficulties are `beginner`, `intermediate`, and `advanced`.
Supported question types are `technical`, `hr`, `behavioral`,
`self_introduction`, `communication`, `resume_based`, and
`project_explanation`. Public question responses omit expected answers and
evaluation criteria; those are kept server-side for scoring.

Create a question (admin):

```json
{
  "jobRoleId": "507f1f77bcf86cd799439011",
  "chapterId": "507f1f77bcf86cd799439012",
  "question": "How would you validate a change to a critical API?",
  "questionType": "technical",
  "difficulty": "intermediate",
  "expectedAnswer": "Define success criteria, test representative and edge cases, and monitor the rollout.",
  "evaluationCriteria": ["Defines measurable criteria", "Includes edge cases", "Explains rollout validation"],
  "tags": ["api", "quality"]
}
```

## Career interview sessions

These are new career-library routes; the existing `POST /api/interviews` and
its numeric SQLite session IDs remain unchanged.

- `POST /api/interviews/start`
- `POST /api/interviews/:sessionId/answer`
- `POST /api/interviews/:sessionId/complete`
- `GET /api/interviews/history?page=1&limit=20`
- `GET /api/interviews/:sessionId`
- `GET /api/interviews/:sessionId/report`

Start request:

```json
{
  "roleSlug": "backend-developer",
  "domainSlug": "software-development",
  "chapterId": "507f1f77bcf86cd799439012",
  "interviewMode": "mixed",
  "difficulty": "intermediate",
  "questionCount": 5
}
```

`jobRoleId` may be used instead of `roleSlug`; `domainSlug` and `chapterId` are
optional. Modes are `technical`, `hr`, `behavioral`, `mixed`, `resume`, and
`project`. The first response includes the current question and
`questionGeneration` metadata, but never returns future questions or answer
keys.

Answers accept text or voice-transcribed text:

```json
{
  "answer": "I would validate the API contract, cover edge cases, and monitor a staged rollout.",
  "inputType": "transcription"
}
```

The existing answer evaluator scores answers against the stored rubric. The
response includes `latestFeedback`; completing the session creates a report.
Scores are on a `0–100` scale. `confidenceScore` is a rubric-derived
completeness proxy, not a psychological assessment. Report/history reads check
both `sessionId` and the authenticated `userId`.

Example report:

```json
{
  "report": {
    "technicalScore": 82,
    "communicationScore": 74,
    "confidenceScore": 68,
    "problemSolvingScore": 79,
    "overallScore": 76,
    "strengths": ["Defines measurable criteria"],
    "weaknesses": ["Includes edge cases"],
    "improvementSuggestions": ["Add the missing idea: ..."]
  }
}
```

## AI behavior

When the configured Ollama or Gemini provider is available, session start asks
it for role-, domain-, mode-, difficulty-, and chapter-specific questions.
Questions are constrained to the selected role. The existing deterministic
question generator and seeded role bank fill gaps when an AI model is not
available; the response reports the source and actual question count. Answers
are evaluated by the existing evaluator, and all session/report reads are
user-scoped.

The career-session start/answer endpoints are rate limited. Invalid requests
return `400`, unauthenticated requests `401`, non-admin writes `403`, missing
resources `404`, conflicting deletes `409`, unavailable MongoDB `503`, and
excessive AI requests `429`.
