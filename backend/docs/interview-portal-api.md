# Interview Portal API

The portal catalog and learning APIs use the existing Express 5 and SQLite
(`better-sqlite3`) backend. The schema is installed automatically at startup;
the first start seeds the initial catalog if no portal books exist. This keeps
existing user accounts, passwords, sessions, and data in the same local
database.

## Initial setup

For development, copy `backend/.env.example` to `backend/.env` if you need to
set environment variables. A catalog is seeded automatically when the portal
tables are empty. To seed the catalog and create or promote an administrator:

```powershell
$env:INTELLIMOCK_ADMIN_EMAIL = "admin@example.com"
$env:INTELLIMOCK_ADMIN_PASSWORD = "use-a-unique-password-of-at-least-12-characters"
$env:INTELLIMOCK_ADMIN_NAME = "Portal Administrator"
npm --prefix backend run seed:portal
```

The command does not overwrite the password of an existing account. It
activates that account and assigns the administrator role. To create or promote
an administrator without seeding the catalog, use
`npm --prefix backend run admin:create` with the same environment variables. A password is needed only
when creating a new account.

In production, set `INTELLIMOCK_JWT_SECRET` to a random secret of at least 32
bytes. Without it, development continues to use the application's existing
database-backed opaque sessions. Existing passwords remain scrypt hashes so
current accounts continue to work.

## Response format

Portal endpoints return JSON in this shape:

```json
{
  "success": true,
  "message": "Books loaded.",
  "data": [],
  "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 }
}
```

Errors use `success: false`, a human-readable `message`, and field-level
`errors` when applicable. Pagination is returned for list endpoints that accept
`page` and `limit`. Existing authentication and application endpoints retain
their established response shapes for frontend compatibility.

## Catalog

All catalog reads return published, non-deleted records. IDs are UUID strings.
Use these routes to traverse the hierarchy:

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/api/books` | Public | Paginated books with nested roles, sub-roles, specializations, and topics |
| GET | `/api/books/:slug` | Public | One book and its published hierarchy |
| GET | `/api/roles/:id` | Public | Role, parent book, and child sub-roles |
| GET | `/api/sub-roles/:id` | Public | Sub-role, parent role/book, and specializations |
| GET | `/api/specializations/:id` | Public | Specialization, its ancestors, and topics |
| GET | `/api/topics/:id` | Public | Topic and its parent hierarchy |
| GET | `/api/specializations/:id/questions` | Public | Published questions in a specialization |
| GET | `/api/questions` | Public | Published questions; filter with `bookId`, `primaryRoleId`, `subRoleId`, `specializationId`, `topicId`, `questionType`, or `difficulty` |

Administrators can create and update books, roles, sub-roles,
specializations, topics, and questions under `/api/books`, `/api/roles`,
`/api/sub-roles`, `/api/specializations`, `/api/topics`, and `/api/questions`.
The matching `PUT` and `DELETE` routes update or soft-delete records.
Parent-child relationships are validated; deletion does not erase historical
attempts.

Question creation accepts `questionType` values `multiple_choice`, `technical`,
`coding`, `practical`, `scenario_based`, `behavioral`, or `hr`; difficulties
`beginner`, `intermediate`, or `advanced`; and stages `L1` through `L6`.
Multiple-choice questions require one correct option. Answers support
explanations, examples, and code solutions.

## Learning and account workflows

These endpoints require a signed-in user unless noted:

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/api/assessments` | Admin | Create a question-backed assessment |
| GET | `/api/assessments` | Public | List published assessments |
| GET | `/api/assessments/:id` | Public | Read a published assessment and questions |
| POST | `/api/assessments/:id/start` | User | Start an attempt |
| POST | `/api/assessments/:id/submit` | User | Submit answers and receive a score |
| GET | `/api/progress` | User | Dashboard summary and enrolled-book progress |
| GET | `/api/progress/books/:bookId` | User | Progress for one book |
| POST | `/api/progress` | User | Mark a book, role, sub-role, specialization, topic, or question complete |
| GET | `/api/saved-questions` | User | List saved questions |
| POST | `/api/saved-questions` | User | Save a question |
| DELETE | `/api/saved-questions/:questionId` | User | Remove a saved question |
| POST | `/api/mock-interviews` | User | Create a technical, HR, coding, or behavioral interview |
| GET | `/api/mock-interviews` | User | List interview history |
| POST | `/api/mock-interviews/:id/submit` | User | Submit interview answers |
| GET | `/api/mock-interviews/:id` | User | Read interview questions, answers, and score |
| GET | `/api/auth/me` | User | Read the current user |
| POST | `/api/auth/change-password` | User | Change the current password and revoke old sessions |

MCQs are scored against their configured correct option. Subjective answers
currently use a simple keyword-overlap score; it is a deterministic practice
aid, not an AI-quality assessment.

