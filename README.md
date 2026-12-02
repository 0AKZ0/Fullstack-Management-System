# Fullstack Management System

A lightweight task-management application with a REST API, SQLite persistence and a responsive browser interface. This repository demonstrates API design, input validation, persistence, automated testing and containerized deployment.

> **Project status:** portfolio/demo application. Authentication and multi-user authorization are not implemented yet; do not expose it to untrusted users as-is.

## Stack

- Node.js 20+
- Express 4
- SQLite with better-sqlite3
- HTML, CSS and vanilla JavaScript
- Node.js built-in test runner
- Docker

## Features

- Create, update, list and delete tasks
- Workflow states: `todo`, `in_progress`, `done`
- Filter by status and search title/description
- Paginated API responses with total counts
- Request validation and consistent JSON errors
- SQLite persistence with WAL mode
- Health endpoint and graceful server shutdown
- Automated API tests and CI workflow

## Run locally

```bash
git clone https://github.com/0AKZ0/Fullstack-Management-System.git
cd Fullstack-Management-System
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:3000. Use `npm start` for a normal start and `npm test` to run the test suite.

## Environment

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP server port |
| `DATABASE_PATH` | `./data/app.db` | SQLite database file |

## REST API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Application/database health |
| GET | `/api/tasks` | List, filter, search and paginate tasks |
| POST | `/api/tasks` | Create a task |
| PATCH | `/api/tasks/:id` | Update task fields |
| DELETE | `/api/tasks/:id` | Delete a task |

### List tasks

`GET /api/tasks?page=1&limit=10&status=todo&q=report`

- `page`: positive integer, defaults to 1
- `limit`: 1–100, defaults to 10
- `status`: optional workflow status
- `q`: optional text search (up to 120 characters)

The response contains `data` and a `pagination` object with `page`, `limit`, `total`, `totalPages`, `hasNextPage` and `hasPreviousPage`.

### Create a task

```json
{
  "title": "Prepare monthly report",
  "description": "Consolidate KPI data",
  "status": "todo"
}
```

Titles are required and limited to 120 characters. Descriptions are limited to 1,000 characters. Unknown fields and invalid statuses are rejected.

## Docker

Build and run the container:

```bash
docker build -t fullstack-management-system .
docker run --rm -p 3000:3000 -v management-data:/app/data fullstack-management-system
```

The named volume keeps SQLite data outside the container lifecycle.

## Project structure

```text
src/       Express API and SQLite initialization
public/    Browser interface
tests/     API integration tests
.github/   Continuous integration workflow
Dockerfile Container image definition
```

## Security and next steps

This is not a production-ready multi-user system. Before production use, implement authentication and per-user authorization, rate limiting, secure headers, deployment secrets, backups, structured observability and a reviewed migration strategy. Never commit credentials or expose the SQLite database file.

## License

MIT — see [LICENSE](LICENSE).