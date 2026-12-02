import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db, closeDatabase } from "./db.js";

const app = express();
const port = Number(process.env.PORT) || 3000;
const root = path.dirname(fileURLToPath(import.meta.url));
const TASK_STATUSES = new Set(["todo", "in_progress", "done"]);
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 100;

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(root, "../public")));

function parsePositiveInteger(value, fallback, maximum = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= maximum ? parsed : null;
}

function validateTaskInput(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object" };
  }
  const allowed = new Set(["title", "description", "status"]);
  const unknown = Object.keys(body).filter(key => !allowed.has(key));
  if (unknown.length) return { error: `Unknown field(s): ${unknown.join(", ")}` };

  const value = {};
  if (!partial || Object.hasOwn(body, "title")) {
    if (typeof body.title !== "string") return { error: "Title must be a string" };
    value.title = body.title.trim();
    if (!value.title || value.title.length > 120) {
      return { error: "Title is required and must be at most 120 characters" };
    }
  }
  if (!partial || Object.hasOwn(body, "description")) {
    if (body.description === undefined && !partial) value.description = "";
    else if (typeof body.description !== "string") return { error: "Description must be a string" };
    else value.description = body.description.trim();
    if (value.description?.length > 1000) {
      return { error: "Description must be at most 1000 characters" };
    }
  }
  if (Object.hasOwn(body, "status")) {
    if (typeof body.status !== "string" || !TASK_STATUSES.has(body.status)) {
      return { error: "Status must be todo, in_progress or done" };
    }
    value.status = body.status;
  } else if (!partial) value.status = "todo";

  if (partial && Object.keys(value).length === 0) {
    return { error: "Provide at least one field to update" };
  }
  return { value };
}

app.get("/api/health", (_req, res) => {
  const result = db.prepare("SELECT 1 AS ok").get();
  res.json({ status: "ok", database: result.ok === 1 });
});

app.get("/api/tasks", (req, res) => {
  const page = parsePositiveInteger(req.query.page, 1);
  const limit = parsePositiveInteger(req.query.limit, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
  const { status, q } = req.query;

  if (!page || !limit) {
    return res.status(400).json({ error: `Page must be positive and limit must be between 1 and ${MAX_PAGE_SIZE}` });
  }
  if (status !== undefined && (typeof status !== "string" || !TASK_STATUSES.has(status))) {
    return res.status(400).json({ error: "Invalid status filter" });
  }
  if (q !== undefined && (typeof q !== "string" || q.length > 120)) {
    return res.status(400).json({ error: "Search query must be a string of at most 120 characters" });
  }

  const conditions = [];
  const parameters = [];
  if (status) {
    conditions.push("status = ?");
    parameters.push(status);
  }
  if (q?.trim()) {
    conditions.push("(title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')");
    const escaped = q.trim().replace(/[\\%_]/g, "\\$&");
    parameters.push(`%${escaped}%`, `%${escaped}%`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const total = db.prepare(`SELECT COUNT(*) AS count FROM tasks ${where}`).get(...parameters).count;
  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset)) return res.status(400).json({ error: "Page is too large" });

  const data = db.prepare(
    `SELECT * FROM tasks ${where} ORDER BY id DESC LIMIT ? OFFSET ?`
  ).all(...parameters, limit, offset);

  res.json({
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1
    }
  });
});

app.post("/api/tasks", (req, res) => {
  const validation = validateTaskInput(req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });
  const { title, description, status } = validation.value;
  const result = db.prepare(
    "INSERT INTO tasks (title, description, status) VALUES (?, ?, ?)"
  ).run(title, description, status);
  const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(task);
});

app.patch("/api/tasks/:id", (req, res) => {
  const id = parsePositiveInteger(req.params.id, null);
  if (!id) return res.status(400).json({ error: "Invalid task id" });
  const validation = validateTaskInput(req.body, { partial: true });
  if (validation.error) return res.status(400).json({ error: validation.error });

  const current = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id);
  if (!current) return res.status(404).json({ error: "Task not found" });
  const next = { ...current, ...validation.value };
  db.prepare(
    "UPDATE tasks SET title = ?, description = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(next.title, next.description, next.status, id);
  res.json(db.prepare("SELECT * FROM tasks WHERE id = ?").get(id));
});

app.delete("/api/tasks/:id", (req, res) => {
  const id = parsePositiveInteger(req.params.id, null);
  if (!id) return res.status(400).json({ error: "Invalid task id" });
  const result = db.prepare("DELETE FROM tasks WHERE id = ?").run(id);
  if (!result.changes) return res.status(404).json({ error: "Task not found" });
  res.status(204).end();
});

app.use("/api", (_req, res) => res.status(404).json({ error: "API route not found" }));
app.use((error, _req, res, _next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ error: "Malformed JSON request body" });
  }
  console.error(error);
  res.status(500).json({ error: "Internal server error" });
});

const server = app.listen(port, () => console.log(`Management app running at http://localhost:${port}`));
function shutdown(signal) {
  console.log(`${signal} received; closing server`);
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

export { app };