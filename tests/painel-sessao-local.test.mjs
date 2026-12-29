import assert from "node:assert/strict";
import { pbkdf2Sync, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { POST as login } from "../app/api/auth/login/route.ts";
import { GET as session } from "../app/api/auth/session/route.ts";
import { GET as clinicState } from "../app/api/clinic-state/route.ts";

test("Master fictício mantém a sessão em novas requisições e carrega o estado inicial", async (t) => {
  const db = new DatabaseSync(":memory:");
  const previousEnv = globalThis.__VIVACLIN_ENV__;
  const previousReady = globalThis.__VIVACLIN_AUTH_READY__;
  t.after(() => {
    globalThis.__VIVACLIN_ENV__ = previousEnv;
    globalThis.__VIVACLIN_AUTH_READY__ = previousReady;
    db.close();
  });
  db.exec(`
    CREATE TABLE auth_users (id INTEGER PRIMARY KEY, username TEXT, display_name TEXT, role TEXT,
      active INTEGER, password_hash TEXT, password_salt TEXT, must_change_password INTEGER);
    CREATE TABLE auth_sessions (id TEXT PRIMARY KEY, user_id INTEGER, expires_at INTEGER, created_at INTEGER);
    CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT, updated_at TEXT, updated_by INTEGER);
  `);
  const email = "master-ficticio@example.test";
  const password = randomBytes(24).toString("hex");
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, 100_000, 32, "sha256").toString("hex");
  db.prepare("INSERT INTO auth_users VALUES (1, ?, ?, 'Master', 1, ?, ?, 0)")
    .run(email, "Master fictício", hash, salt.toString("base64"));
  db.prepare("INSERT INTO clinic_state VALUES ('main', ?, ?, 1)")
    .run(JSON.stringify({ appointments: [], patients: [], fixture: true }), "2026-12-01T00:00:00.000Z");
  globalThis.__VIVACLIN_ENV__ = { DB: {
    prepare(sql) {
      const statement = db.prepare(sql);
      const bind = (...args) => ({
        first: async () => statement.get(...args) ?? null,
        all: async () => ({ results: statement.all(...args) }),
        run: async () => statement.run(...args),
      });
      return { ...bind(), bind };
    },
    batch: statements => Promise.all(statements.map(statement => statement.run())),
  } };
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();

  const base = "http://127.0.0.1:3001";
  assert.equal((await clinicState(new Request(base + "/api/clinic-state"))).status, 401);
  const response = await login(new Request(base + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: email, password }),
  }));
  assert.equal(response.status, 200);
  const sessionHeader = response.headers.get("set-cookie");
  assert.match(sessionHeader, /HttpOnly/);
  const cookie = sessionHeader.split(";")[0];
  const request = path => new Request(base + path, { headers: { Cookie: cookie } });
  const firstSession = await session(request("/api/auth/session"));
  assert.equal(firstSession.status, 200);
  assert.equal((await firstSession.json()).user.role, "Master");
  const firstState = await clinicState(request("/api/clinic-state"));
  assert.equal(firstState.status, 200);
  assert.equal((await firstState.json()).payload.fixture, true);
  assert.equal((await session(request("/api/auth/session"))).status, 200);
  assert.equal(db.prepare("SELECT count(*) AS total FROM auth_sessions").get().total, 1);
});
