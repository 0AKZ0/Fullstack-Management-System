# Fullstack Management System

A compact task and project management application built with a lightweight Node.js backend, a REST API, SQLite persistence and a browser-based interface.

The repository contains a runnable application intended for learning and portfolio demonstration. It is not presented as a production-ready multi-tenant SaaS.

## Technology

- **Runtime:** Node.js 20+
- **Backend:** Express 4
- **Database:** SQLite through `better-sqlite3`
- **Frontend:** HTML, CSS and vanilla JavaScript
- **Tests:** Node.js built-in test runner

## Features

- Create and manage tasks
- List tasks and filter them by status
- Update task information and workflow status
- Persist application data in SQLite
- Expose a small REST API
- Run automated API tests

## Project structure

```text
.
├── src/
│   ├── db.js
│   └── server.js
├── public/
│   ├── app.js
│   ├── index.html
│   └── styles.css
├── tests/
│   └── api.test.js
├── data/                 # created locally when the app runs
├── .env.example
└── package.json
```

## Requirements

- Node.js 20 or newer
- npm

## Run locally

```bash
git clone https://github.com/0AKZ0/Fullstack-Management-System.git
cd Fullstack-Management-System
npm install
cp .env.example .env
npm run dev
```

Open the local address printed by the server (by default, `http://localhost:3000`).

For a regular start:

```bash
npm start
```

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/tasks` | List tasks; supports status filtering |
| POST | `/api/tasks` | Create a task |
| PATCH | `/api/tasks/:id` | Update task fields or status |
| DELETE | `/api/tasks/:id` | Delete a task |
| GET | `/api/health` | Health check |

Example task payload:

```json
{
  "title": "Prepare monthly report",
  "description": "Consolidate KPI data",
  "status": "todo"
}
```

Supported statuses: `todo`, `in_progress` and `done`.

## Tests

Run the automated test suite with:

```bash
npm test
```

## Security and production scope

This project is a demonstration application. Before exposing it to real users, add and verify appropriate authentication and authorization, request validation, rate limiting, secure deployment configuration, structured logging, database backups and operational monitoring. Do not expose the SQLite database file or commit real credentials.

## License

MIT. See [LICENSE](LICENSE).
