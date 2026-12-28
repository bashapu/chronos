# ChronOS

ChronOS is a job scheduling application with a React dashboard, an Express API, PostgreSQL job records, and BullMQ workers backed by Redis. It supports one-time jobs, recurring schedules, cancellation, rescheduling, status tracking, and per-attempt execution history.

## Architecture

```mermaid
flowchart LR
    UI[React dashboard] --> API[Express API]
    API --> DB[(PostgreSQL)]
    API --> Q[BullMQ queue in Redis]
    Q --> W[Background worker]
    W --> DB
```

The API and worker are separate processes. The API validates requests, stores jobs, and schedules BullMQ jobs. The worker claims eligible jobs, writes an execution record for each attempt, and updates the parent status. BullMQ retries failures up to three times with exponential backoff. Recurring schedules use UTC and remain eligible for later occurrences after each run.

## Technology

- Node.js and TypeScript
- Express 5
- PostgreSQL 17
- Redis 7 and BullMQ
- React 19, TypeScript, and Vite
- Docker Compose and GitHub Actions

## Prerequisites

- Node.js 22 or newer
- npm
- Docker with the Compose plugin

## Local development

Start PostgreSQL and Redis from the repository root:

```sh
docker compose up -d postgres redis
```

Configure the backend environment:

```sh
cd backend
cp .env.example .env
```

Set `DATABASE_URL` to the local database, for example `postgresql://chronos:chronos_dev@localhost:5432/chronos`. The defaults for Redis are `REDIS_HOST=localhost` and `REDIS_PORT=6379`. `PORT` defaults to `3000`.

Apply migrations and start the API:

```sh
npm ci
npm run migrate
npm run dev
```

In another terminal, start the background worker:

```sh
cd backend
npm run worker:dev
```

In a third terminal, start the dashboard:

```sh
cd frontend
npm ci
npm run dev
```

Vite serves the dashboard at `http://localhost:5173` and proxies `/api` to `http://localhost:3000`. Set `VITE_API_BASE_URL` only when the API is hosted at a different base path. `FRONTEND_URL` can add one allowed browser origin to the API CORS configuration.

## Docker Compose

Build and start the complete local stack:

```sh
docker compose up --build
```

The stack includes the frontend, API, worker, PostgreSQL, Redis, and a one-shot migration service. API and worker startup waits for successful migrations and healthy database/Redis services. The API health check verifies its PostgreSQL connection.

Local endpoints:

- Dashboard: `http://localhost:8080`
- API: `http://localhost:3001/api`
- Health: `http://localhost:3001/api/health`
- Swagger UI: `http://localhost:3001/api/docs/`
- OpenAPI JSON: `http://localhost:3001/api/openapi.json`

The Compose file currently uses development database credentials. Use environment-specific secrets and deployment configuration before exposing a stack outside a trusted development environment. This repository does not contain a remote deployment target or a verified production deployment.

### Production container deployment

`docker-compose.production.yml` runs the API, worker, migration step, and frontend using published container images. It expects PostgreSQL and Redis to be provided as external services; their persistence, backups, network access, and credentials are managed by the deployment environment.

Create a private environment file on the deployment host with these values:

| Variable | Purpose |
|---|---|
| `CHRONOS_BACKEND_IMAGE` | Versioned GHCR backend image, also used by the worker and migration service |
| `CHRONOS_FRONTEND_IMAGE` | Versioned GHCR frontend image |
| `DATABASE_URL` | PostgreSQL connection URL |
| `REDIS_URL` | Redis connection URL; use `rediss://` when the provider requires TLS |
| `FRONTEND_PORT` | Optional published frontend port; defaults to `8080` |
| `FRONTEND_URL` | Optional allowed browser origin for the API |

Then validate and start the stack:

```sh
docker compose -f docker-compose.production.yml config --quiet
docker compose -f docker-compose.production.yml up -d
```

The `Release ChronOS images` workflow runs on version tags such as `v1.2.3`. It reruns backend and frontend checks, then publishes versioned backend and frontend images to GHCR. The workflow does not deploy to a host; an operator or a platform-specific deployment workflow must run the production Compose file with the required environment values.

## API

The OpenAPI contract and interactive Swagger UI are served by the API. Current routes:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | API and database health |
| `POST` | `/api/jobs` | Create a one-time or recurring job |
| `GET` | `/api/jobs` | List jobs |
| `GET` | `/api/jobs/{id}` | Retrieve one job |
| `GET` | `/api/jobs/{id}/executions` | Read execution attempts |
| `POST` | `/api/jobs/{id}/cancel` | Cancel a pending job |
| `PATCH` | `/api/jobs/{id}/schedule` | Reschedule a pending one-time job |

No authentication is implemented. Job priority is stored, but queue ordering by priority is not configured.

## Migrations

Migrations use `node-pg-migrate` and the `DATABASE_URL` environment variable:

```sh
cd backend
npm run migrate
```

Docker Compose runs migrations before starting the API and worker.

## Tests and checks

The backend integration suite requires dedicated test services and refuses to run without the expected test database name and Redis port.

Start the isolated test services from `backend/`:

```sh
npm run test:infra:up
```

Run the integration suite:

```sh
CHRONOS_TEST_DATABASE_URL=postgres://chronos_test:chronos_test@localhost:55432/chronos_test \
CHRONOS_TEST_REDIS_URL=redis://localhost:6380 \
npm test
```

The test runner builds the backend, applies migrations to `chronos_test`, and runs an API process plus a separate worker against the dedicated test Redis service. Tests clean up only records and queue jobs they create. Coverage includes health and validation, job creation/list/retrieval, cancellation, rescheduling, successful execution, recurring occurrences, retry attempts and logs, and a small concurrent batch.

Stop the isolated test services when finished:

```sh
npm run test:infra:stop
```

Available checks:

```sh
cd backend
npm run lint
npm run type-check
npm run build
```

```sh
cd frontend
npm run lint
npm run build
```

GitHub Actions runs backend and frontend checks, backend integration tests, Compose configuration validation, and Docker image builds on `main`, `master`, and `dev` pushes and pull requests. Version-tag releases rerun the checks and publish images to GHCR. No remote host deployment has been configured or verified.

## Known limitations

- The worker currently has a placeholder execution handler; it demonstrates scheduling and lifecycle behavior but does not run arbitrary user-defined task code.
- Running jobs cannot be cancelled.
- Priority is persisted but does not influence BullMQ ordering.
- Search and status filtering are performed in the browser after the API returns the full job list; pagination is not implemented.
- The development Compose file uses development credentials. Production Compose expects externally managed PostgreSQL and Redis services and secret environment values.
- GHCR image publishing is automated for version tags, but remote host rollout and production deployment verification remain future work.
