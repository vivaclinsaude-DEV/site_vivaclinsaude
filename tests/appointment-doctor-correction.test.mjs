import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { PATCH } from "../app/api/appointments/manage/route.ts";
import { readClinicState } from "../app/auth-server.ts";
import { medicalRecordStorageKey } from "../app/medical-record-storage.ts";

test("only Master can correct a finalized consultation without rewriting its clinical records", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
  const appointment = { date: "2026-11-18", time: "09:00", patient: "Paciente de Teste", detail: "Geriatria • Dra. Original", status: "Finalizada", paid: true };
  const key = medicalRecordStorageKey(appointment);
  const inProgress = { ...appointment, time: "10:00", status: "Em atendimento" };
  const snapshot = {
    appointments: [appointment, inProgress],
    professionals: [{ id: 9, name: "Dra. Correta", active: true, isDoctor: true }],
    savedMedicalNotes: { [key]: "Evolução original." },
    medicalEvolutions: { [key]: [{ professionalName: "Dra. Original" }] },
    medicalPrescriptions: { [key]: [{ professionalName: "Dra. Original" }] },
  };
  const insert = db.prepare("INSERT INTO clinic_state VALUES ('main', ?, '2026-11-20T12:00:00Z', 1)");
  insert.run(JSON.stringify(snapshot));
  const previousEnv = globalThis.__VIVACLIN_ENV__;
  const previousReady = globalThis.__VIVACLIN_AUTH_READY__;
  let role = "Administrador";
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_ENV__ = { DB: { prepare(query) {
    if (query.includes("FROM auth_sessions")) {
      return { bind: () => ({ first: async () => ({ id: 1, username: "staff@example.test", display_name: "Usuário autorizado", role, must_change_password: 0 }) }) };
    }
    if (query.includes("FROM auth_users")) return { all: async () => ({ results: [] }) };
    const statement = db.prepare(query);
    const bind = (...args) => ({
      first: async () => statement.get(...args),
      all: async () => ({ results: statement.all(...args) }),
    });
    return { ...bind(), bind };
  } } };
  const payload = { key, expectedDoctor: "Dra. Original", doctorId: 9, reason: "Cadastro administrativo corrigido." };
  const request = body => new Request("https://vivaclin.example.test/api/appointments/manage", {
    method: "PATCH", headers: { Cookie: "vivaclin_session=session", "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  try {
    assert.equal((await PATCH(request(payload))).status, 403);
    role = "Master";
    assert.equal((await PATCH(request({ ...payload, key: medicalRecordStorageKey(inProgress) }))).status, 409);
    assert.equal((await PATCH(request({ ...payload, doctorId: 99 }))).status, 422);
    const response = await PATCH(request(payload));
    assert.equal(response.status, 200);
    assert.equal((await response.json()).audit.user, "Usuário autorizado");
    assert.equal((await PATCH(request(payload))).status, 409);
    const loaded = await readClinicState(request(payload));
    assert.deepEqual(loaded.payload.appointments[0], { ...appointment, tone: "green", responsibleDoctor: "Dra. Correta" });
    assert.deepEqual(loaded.payload.medicalEvolutions, snapshot.medicalEvolutions);
    assert.deepEqual(loaded.payload.medicalPrescriptions, snapshot.medicalPrescriptions);
    assert.equal(loaded.payload.administrativeAudits["Consultas e agenda"].length, 1);
    assert.deepEqual(JSON.parse(db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get().payload), snapshot);
  } finally {
    globalThis.__VIVACLIN_ENV__ = previousEnv;
    globalThis.__VIVACLIN_AUTH_READY__ = previousReady;
    db.close();
  }
});
