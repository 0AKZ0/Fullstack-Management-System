import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import fs from "node:fs";

const port = 3198 + Math.floor(Math.random() * 1000);
const dbPath = `./data/test-app-${port}.db`;
const server = spawn(process.execPath, ["src/server.js"], {
  env: { ...process.env, PORT: String(port), DATABASE_PATH: dbPath },
  stdio: "ignore"
});
const base = `http://127.0.0.1:${port}`;

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return;
    } catch {}
    await delay(100);
  }
  throw new Error("Test server did not start");
}

before(waitForServer);
after(async () => {
  if (server.exitCode === null && server.signalCode === null) {
    const exited = once(server, "exit");
    server.kill("SIGTERM");
    await Promise.race([exited, delay(5000)]);
  }
  for (const file of [dbPath, dbPath + "-shm", dbPath + "-wal"]) {
    try { fs.unlinkSync(file); } catch {}
  }
});

async function jsonRequest(path, options = {}) {
  return fetch(`${base}${path}`, {
    ...options,
    headers: { "content-type": "application/json", ...(options.headers || {}) }
  });
}

test("health endpoint confirms database connectivity", async () => {
  const response = await fetch(`${base}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", database: true });
});

test("task lifecycle supports create, list, update and delete", async () => {
  const createdResponse = await jsonRequest("/api/tasks", {
    method: "POST",
    body: JSON.stringify({ title: "Test task", description: "Created by test" })
  });
  assert.equal(createdResponse.status, 201);
  const task = await createdResponse.json();
  assert.equal(task.title, "Test task");
  assert.equal(task.status, "todo");

  const updateResponse = await jsonRequest(`/api/tasks/${task.id}`, {
    method: "PATCH", body: JSON.stringify({ status: "done" })
  });
  assert.equal((await updateResponse.json()).status, "done");

  const list = await (await jsonRequest("/api/tasks")).json();
  assert.equal(list.pagination.total, 1);
  assert.equal(list.data[0].id, task.id);

  const deleted = await jsonRequest(`/api/tasks/${task.id}`, { method: "DELETE" });
  assert.equal(deleted.status, 204);
  const missing = await jsonRequest(`/api/tasks/${task.id}`);
  assert.equal(missing.status, 404);
});

test("list endpoint supports status, search and pagination", async () => {
  for (const title of ["Alpha report", "Beta report", "Gamma task"]) {
    const response = await jsonRequest("/api/tasks", {
      method: "POST", body: JSON.stringify({ title })
    });
    assert.equal(response.status, 201);
  }
  const firstPage = await (await jsonRequest("/api/tasks?q=report&page=1&limit=1")).json();
  assert.equal(firstPage.data.length, 1);
  assert.equal(firstPage.pagination.total, 2);
  assert.equal(firstPage.pagination.totalPages, 2);
  assert.equal(firstPage.pagination.hasNextPage, true);

  const filtered = await (await jsonRequest("/api/tasks?status=todo")).json();
  assert.equal(filtered.data.length, 3);
});

test("invalid input returns consistent 400 errors", async () => {
  const emptyTitle = await jsonRequest("/api/tasks", {
    method: "POST", body: JSON.stringify({ title: "   " })
  });
  assert.equal(emptyTitle.status, 400);

  const unknownField = await jsonRequest("/api/tasks", {
    method: "POST", body: JSON.stringify({ title: "Valid", admin: true })
  });
  assert.equal(unknownField.status, 400);

  const invalidPage = await jsonRequest("/api/tasks?page=0");
  assert.equal(invalidPage.status, 400);

  const malformed = await fetch(`${base}/api/tasks`, {
    method: "POST", headers: { "content-type": "application/json" }, body: "{invalid"
  });
  assert.equal(malformed.status, 400);
});