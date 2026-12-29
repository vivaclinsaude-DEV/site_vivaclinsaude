import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { eligibleFinalizedReturnOrigins } from "../app/finalized-return-correction.ts";
import { PATCH } from "../app/api/appointments/manage/route.ts";
import { readClinicState } from "../app/auth-server.ts";
import { medicalRecordStorageKey } from "../app/medical-record-storage.ts";

test("only Master can reclassify a paid finalized appointment and consume its return eligibility", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
  const appointment = { date: "2026-03-26", time: "09:00", patient: "Paciente de Teste", detail: "Geriatria • Dra. Original", status: "Finalizada", paid: true, price: 180, paymentMethod: "Pix", plan: "Particular", consultationType: "Consulta" };
  const key = medicalRecordStorageKey(appointment);
  const origin = { ...appointment, date: "2026-03-02", paid: true };
  assert.deepEqual(eligibleFinalizedReturnOrigins([origin, appointment], { ...origin, paid: false }), []);
  assert.deepEqual(eligibleFinalizedReturnOrigins([origin, appointment], appointment), [origin]);
  const duplicatePatients = [{ id: "a", name: "Paciente de Teste", cpf: "032.908.236-19", phone: "" }, { id: "b", name: "PACIENTE DE TESTE", cpf: "03290823619", phone: "" }];
  const linkedTarget = { ...appointment, patientId: "a" };
  const linkedOrigin = { ...origin, patientId: "b" };
  assert.deepEqual(eligibleFinalizedReturnOrigins([linkedOrigin], linkedTarget), []);
  assert.deepEqual(eligibleFinalizedReturnOrigins([linkedOrigin], linkedTarget, duplicatePatients), [linkedOrigin]);
  const inProgress = { ...appointment, time: "10:00", status: "Em atendimento" };
  const snapshot = {
    existingHistory: "x".repeat(2_200_000),
    appointments: [appointment, inProgress, origin],
    professionals: [{ id: 9, name: "Dra. Correta", active: true, isDoctor: true }],
    savedMedicalNotes: { [key]: "Evolução original." },
    medicalEvolutions: { [key]: [{ professionalName: "Dra. Original" }] },
    medicalPrescriptions: { [key]: [{ professionalName: "Dra. Original" }] },
  };
  const insert = db.prepare("INSERT INTO clinic_state VALUES ('main', ?, '2026-11-20T12:00:00Z', 1)");
  insert.run(JSON.stringify(snapshot));
  const previousDb = globalThis.__VIVACLIN_SUPABASE_DB__;
  const previousEnv = globalThis.__VIVACLIN_ENV__;
  const previousReady = globalThis.__VIVACLIN_AUTH_READY__;
  let role = "Administrador";
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_ENV__ = undefined;
  globalThis.__VIVACLIN_SUPABASE_DB__ = { prepare(query) {
    if (query.includes("FROM auth_sessions")) {
      return { bind: () => ({ first: async () => ({ id: 1, username: "staff@example.test", display_name: "Usuário autorizado", role, must_change_password: 0 }) }) };
    }
    if (/FROM (pacientes|consultas)\b/.test(query)) return { all: async () => ({ results: [] }) };
    if (query.includes("FROM auth_users")) return { all: async () => ({ results: [] }) };
    const statement = db.prepare(query);
    const bind = (...args) => ({
      first: async () => statement.get(...args),
      all: async () => ({ results: statement.all(...args) }),
    });
    return { ...bind(), bind };
  } };
  const payload = { action: "correct-return", key, originKey: medicalRecordStorageKey(origin), reason: "Cadastro administrativo corrigido." };
  const request = body => new Request("https://vivaclin.example.test/api/appointments/manage", {
    method: "PATCH", headers: { Cookie: "vivaclin_session=session", "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  try {
    assert.equal((await PATCH(request(payload))).status, 403);
    role = "Master";
    assert.equal((await PATCH(request({ ...payload, key: medicalRecordStorageKey(inProgress) }))).status, 409);
    assert.equal((await PATCH(request({ ...payload, originKey: key }))).status, 409);
    assert.equal((await PATCH(request({ ...payload, key: medicalRecordStorageKey(origin) }))).status, 409);
    assert.equal((await PATCH(request(payload))).status, 409);
    const response = await PATCH(request({ ...payload, confirmPaidAdjustment: true }));
    assert.equal(response.status, 200);
    const { audit } = (await response.json()).correction;
    assert.equal(audit.user, "Usuário autorizado");
    assert.match(audit.detail, /Situação financeira anterior: Pago/);
    assert.equal((await PATCH(request(payload))).status, 409);
    const loaded = await readClinicState(request(payload));
    const corrected = loaded.payload.appointments.find(item => medicalRecordStorageKey(item) === key);
    assert.equal(corrected.status, "Finalizada");
    assert.equal(corrected.consultationType, "Retorno");
    assert.equal(corrected.price, 0);
    assert.equal(corrected.paid, false);
    assert.equal(corrected.returnReferenceKey, medicalRecordStorageKey(origin));
    assert.equal(loaded.payload.appointments.find(item => item.date === origin.date).price, 180);
    assert.deepEqual(loaded.payload.medicalEvolutions, snapshot.medicalEvolutions);
    assert.deepEqual(loaded.payload.medicalPrescriptions, snapshot.medicalPrescriptions);
    assert.equal(loaded.payload.administrativeAudits["Consultas e agenda"].length, 1);
    const stored = JSON.parse(db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get().payload);
    assert.equal(stored.existingHistory, snapshot.existingHistory);
    assert.deepEqual(stored.savedMedicalNotes, snapshot.savedMedicalNotes);
    assert.equal(stored.finalizedReturnCorrections.length, 1);
  } finally {
    globalThis.__VIVACLIN_SUPABASE_DB__ = previousDb;
    globalThis.__VIVACLIN_ENV__ = previousEnv;
    globalThis.__VIVACLIN_AUTH_READY__ = previousReady;
    db.close();
  }
});
