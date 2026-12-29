import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { PUT } from "../app/api/patients/manage/route.ts";
import { createSupabaseDatabase } from "../app/supabase-database.ts";
import { savePatientSnapshot } from "../app/clinic-state-persistence.ts";

test("concurrent patient saves preserve both records and retrying the same ID is idempotent", async () => {
  const sqlite = new DatabaseSync(":memory:");
  const previousRuntime = globalThis.__VIVACLIN_ENV__;
  const previousAuth = globalThis.__VIVACLIN_AUTH_READY__;
  sqlite.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_ENV__ = { DB: {
    prepare(query) {
      if (query.includes("FROM auth_sessions")) {
        return { bind: () => ({ first: async () => ({ id: 1, username: "admin@example.test", display_name: "Administrador Teste", role: "Administrador", must_change_password: 0 }) }) };
      }
      const statement = sqlite.prepare(query);
      return { first: async () => statement.get(), bind: (...args) => ({ first: async () => statement.get(...args) }) };
    },
  } };
  const save = (id, name) => PUT(new Request("https://clinic.example.test/api/patients/manage", {
    method: "PUT",
    headers: { Cookie: "vivaclin_session=test-session", "Content-Type": "application/json" },
    body: JSON.stringify({ patient: { id, name } }),
  }));
  try {
    const responses = await Promise.all([save("p1", "Paciente Teste A"), save("p2", "Paciente Teste B")]);
    assert.deepEqual(responses.map(response => response.status), [200, 200]);
    const initial = await responses[0].json();
    const retry = await save("p1", "Paciente Teste A");
    assert.deepEqual(await retry.json(), initial);
    assert.equal((await save("p3", "Paciente Teste A")).status, 409);
    const { payload } = sqlite.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get();
    assert.deepEqual(JSON.parse(payload).patients.map(patient => patient.id).sort(), ["p1", "p2"]);
    assert.equal(new Set(JSON.parse(payload).patients.map(patient => patient.registrationNumber)).size, 2);
  } finally {
    globalThis.__VIVACLIN_ENV__ = previousRuntime;
    globalThis.__VIVACLIN_AUTH_READY__ = previousAuth;
    sqlite.close();
  }
});

test("Supabase uses a conditional update and confirms the returned patient snapshot", async () => {
  const originalFetch = globalThis.fetch;
  const previous = "2026-11-18T12:00:00.000Z";
  const savedRows = [[{ state_key: "main" }], []];
  globalThis.fetch = async (input, request) => {
    const url = new URL(input);
    assert.equal(url.searchParams.get("state_key"), "eq.main");
    assert.equal(url.searchParams.get("updated_at"), "eq." + previous);
    assert.equal(request.method, "PATCH");
    const update = JSON.parse(request.body);
    assert.equal(update.payload, "{}");
    assert.equal(new Date(update.updated_at).toISOString(), update.updated_at);
    return Response.json(savedRows.shift());
  };
  try {
    const db = createSupabaseDatabase("https://fake.example.test", "sb_secret_test");
    await savePatientSnapshot(db, "{}", previous, 1);
    await assert.rejects(savePatientSnapshot(db, "{}", previous, 1), /PATIENT_STATE_WRITE_CONFLICT/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
