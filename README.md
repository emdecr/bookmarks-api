# Bookmarks API

A REST API for saving, tagging, and searching personal bookmarks. Built with Express, TypeScript, and PostgreSQL.

This is a learning project designed to cover the fundamentals of building a production-style API: CRUD operations, input validation, authentication middleware, error handling, pagination, database migrations, integration testing, and CI/CD.

---

## What You Need Installed

- **Node.js 20+** — [Download here](https://nodejs.org/). Run `node --version` to check.
- **Docker Desktop** — [Download here](https://www.docker.com/products/docker-desktop/). This runs the PostgreSQL database in a container so you don't need to install Postgres directly.
- **Git** — You probably already have this. Run `git --version` to check.

---

## Getting Started

### 1. Clone the repo and install dependencies

```bash
git clone <your-repo-url>
cd bookmarks-api
npm install
```

### 2. Start the database

This spins up a PostgreSQL container in the background using Docker:

```bash
docker compose up -d
```

To check it's running: `docker compose ps` — you should see the `db` service with a status of "Up".

### 3. Set up environment variables

```bash
cp .env.example .env
```

The defaults work out of the box for local development. Open `.env` if you want to see what's there — it contains the database connection string, server port, and a dev API key.

### 4. Run database migrations

This creates the `users` and `bookmarks` tables and seeds a dev user:

```bash
npm run migrate:up
```

### 5. Start the dev server

```bash
npm run dev
```

You should see `Server running on port 3000`. The server auto-restarts when you change files.

### 6. Test that it works

```bash
curl localhost:3000/health
```

Expected response:

```json
{ "status": "ok", "timestamp": "2026-03-15T..." }
```

---

## Using the API

Every request to `/bookmarks` requires an API key in the `x-api-key` header. The dev seed user's key is `dev-api-key-change-me` (set in your `.env` file).

### Create a bookmark

```bash
curl -X POST localhost:3000/bookmarks \
  -H "Content-Type: application/json" \
  -H "x-api-key: dev-api-key-change-me" \
  -d '{
    "url": "https://developer.mozilla.org",
    "title": "MDN Web Docs",
    "description": "The go-to reference for web technologies",
    "tags": ["docs", "reference", "web"]
  }'
```

Returns `201 Created` with the new bookmark including its generated `id`.

### List all bookmarks

```bash
curl "localhost:3000/bookmarks" \
  -H "x-api-key: dev-api-key-change-me"
```

Returns a paginated list with metadata:

```json
{
  "data": [ ... ],
  "meta": { "total": 12, "limit": 20, "offset": 0 }
}
```

### Filter by tag

```bash
curl "localhost:3000/bookmarks?tag=reference" \
  -H "x-api-key: dev-api-key-change-me"
```

### Search by title or description

```bash
curl "localhost:3000/bookmarks?search=mozilla" \
  -H "x-api-key: dev-api-key-change-me"
```

### Paginate results

```bash
curl "localhost:3000/bookmarks?limit=5&offset=10" \
  -H "x-api-key: dev-api-key-change-me"
```

### Get a single bookmark

```bash
curl "localhost:3000/bookmarks/BOOKMARK_ID_HERE" \
  -H "x-api-key: dev-api-key-change-me"
```

### Update a bookmark

Only send the fields you want to change — everything else stays the same:

```bash
curl -X PATCH "localhost:3000/bookmarks/BOOKMARK_ID_HERE" \
  -H "Content-Type: application/json" \
  -H "x-api-key: dev-api-key-change-me" \
  -d '{ "title": "Updated Title", "tags": ["updated", "new-tag"] }'
```

### Delete a bookmark

```bash
curl -X DELETE "localhost:3000/bookmarks/BOOKMARK_ID_HERE" \
  -H "x-api-key: dev-api-key-change-me"
```

Returns `204 No Content` — the response body is empty because the resource no longer exists.

---

## API Reference

| Method | Path               | Description             | Auth Required |
|--------|--------------------|-------------------------|---------------|
| GET    | `/health`          | Health check            | No            |
| POST   | `/bookmarks`       | Create a bookmark       | Yes           |
| GET    | `/bookmarks`       | List bookmarks          | Yes           |
| GET    | `/bookmarks/:id`   | Get a single bookmark   | Yes           |
| PATCH  | `/bookmarks/:id`   | Update a bookmark       | Yes           |
| DELETE | `/bookmarks/:id`   | Delete a bookmark       | Yes           |

### Query parameters for `GET /bookmarks`

| Param    | Type   | Default | Description                          |
|----------|--------|---------|--------------------------------------|
| `limit`  | number | 20      | Results per page (1–100)             |
| `offset` | number | 0       | Number of results to skip            |
| `tag`    | string | —       | Filter to bookmarks with this tag    |
| `search` | string | —       | Search title and description (ILIKE) |

---

## Response Format

Every response follows the same shape so clients can handle them predictably.

**Successful response:**

```json
{
  "data": { "id": "...", "url": "...", "title": "..." },
  "meta": { "total": 42, "limit": 20, "offset": 0 }
}
```

`meta` is only present on list endpoints. Single-resource endpoints just return `data`.

**Error response:**

```json
{
  "error": {
    "message": "Validation failed",
    "details": {
      "fieldErrors": {
        "url": ["Invalid url"],
        "title": ["Required"]
      }
    }
  }
}
```

`details` is only present on validation errors (422). Other errors just have `message`.

### Status codes

| Code | Meaning               | When you'll see it                          |
|------|-----------------------|---------------------------------------------|
| 200  | OK                    | Successful GET or PATCH                     |
| 201  | Created               | Successful POST (new resource created)      |
| 204  | No Content            | Successful DELETE                           |
| 401  | Unauthorized          | Missing or invalid `x-api-key` header       |
| 404  | Not Found             | Bookmark ID doesn't exist                   |
| 422  | Unprocessable Entity  | Request body failed validation              |
| 500  | Internal Server Error | Something unexpected broke                  |
| 503  | Service Unavailable   | Database is unreachable (health check only)  |

---

## Running Tests

Tests run against a real PostgreSQL database using Supertest (no mocks). Make sure Docker is running first.

```bash
# Run tests once
npm test

# Run tests in watch mode (re-runs on file changes)
npm run test:watch
```

The test suite covers:
- Creating bookmarks (valid input, invalid URL, missing fields)
- Authentication (requests without an API key are rejected)
- Listing with pagination and tag filtering
- Fetching a single bookmark and 404 for missing ones
- Updating a bookmark (partial update, unchanged fields preserved)
- Deleting a bookmark and verifying it's gone

---

## How CI Works

The `.github/workflows/ci.yml` file defines a GitHub Actions pipeline that runs automatically on every push to `main` and on pull requests.

What it does:
1. Spins up a fresh PostgreSQL container
2. Installs Node.js and project dependencies
3. Runs database migrations
4. Runs the full test suite

If any test fails, the pipeline fails and you'll see a red X on the commit. This catches bugs before they reach production.

---

## Project Structure

```
bookmarks-api/
├── src/
│   ├── index.ts              — Entry point (starts the server)
│   ├── app.ts                — Express app setup (exported for testing)
│   ├── config.ts             — Reads environment variables
│   ├── db/
│   │   ├── pool.ts           — PostgreSQL connection pool
│   │   └── migrations/       — SQL migration files
│   ├── middleware/
│   │   ├── auth.ts           — API key authentication
│   │   ├── errorHandler.ts   — Centralized error formatting
│   │   └── requestLogger.ts  — Logs request method, path, status, duration
│   ├── routes/
│   │   ├── bookmarks.ts      — All /bookmarks CRUD endpoints
│   │   └── health.ts         — GET /health
│   ├── schemas/
│   │   └── bookmark.ts       — Zod validation schemas
│   ├── errors/
│   │   └── AppError.ts       — Custom error class
│   └── types/
│       └── express.d.ts      — Adds userId to Express Request type
├── tests/
│   ├── setup.ts              — Test database setup and teardown
│   ├── health.test.ts        — Health check tests
│   └── bookmarks.test.ts     — Bookmark CRUD tests
├── .github/workflows/ci.yml  — GitHub Actions pipeline
├── docker-compose.yml        — Local PostgreSQL via Docker
├── .env.example              — Template for environment variables
├── package.json
├── tsconfig.json
└── README.md
```

---

## Useful Commands

| Command               | What it does                                  |
|-----------------------|-----------------------------------------------|
| `npm run dev`         | Start dev server with auto-restart            |
| `npm run build`       | Compile TypeScript to JavaScript              |
| `npm start`           | Run compiled production build                 |
| `npm run migrate:up`  | Run pending database migrations               |
| `npm run migrate:down`| Roll back the last migration                  |
| `npm test`            | Run test suite                                |
| `npm run test:watch`  | Run tests in watch mode                       |
| `docker compose up -d`| Start the database                            |
| `docker compose down` | Stop the database (data is preserved)         |
| `docker compose down -v` | Stop the database and wipe all data        |

---

## Key Concepts Practiced

If you're using this project to learn, here's what each part of the codebase teaches you:

- **`app.ts` vs `index.ts`** — Separating app definition from server startup so tests can import the app without starting a real server.
- **Zod schemas** — Defining validation rules and TypeScript types in one place. Catches bad input at the API boundary before it hits the database.
- **Middleware ordering** — `express.json()` → logger → routes → error handler. The sequence matters. Auth middleware is scoped to protected routes only.
- **Parameterized queries** — Using `$1, $2` placeholders instead of string interpolation prevents SQL injection.
- **`RETURNING *`** — A PostgreSQL feature that returns the inserted/updated row without a second query.
- **Connection pooling** — Reusing database connections across requests instead of opening a new one each time.
- **Consistent error responses** — A custom `AppError` class plus a centralized error handler means every error follows the same JSON shape.
- **Integration tests** — Testing against a real database with actual HTTP requests, not mocks. Tests the full stack including middleware.
- **CI with services** — GitHub Actions spinning up a real Postgres container to run tests, mirroring what happens locally.
