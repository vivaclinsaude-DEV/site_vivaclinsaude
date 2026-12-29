import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { writeClinicState } from "../app/auth-server.ts";
import { roleCanAccessView, roleCanScheduleAppointments, roleCanUseGlobalSearch } from "../app/role-access.ts";
import { professionalCanAccessMedicalRecord } from "../app/professional-access.ts";
import { mayEditMedicalEvolution, mayFinalizeHistoricalConsultation } from "../app/medical-record-rules.ts";
import { clinicalRecordWriteIsAuthorized, restrictClinicalRecordState } from "../app/clinical-record-access.ts";
import { clinicStateWriteIsAuthorized } from "../app/clinic-state-access.ts";
import { POST } from "../app/api/users/access/route.ts";

const master = { role: "Master", name: "Master Teste", username: "master@example.test" };
const key = "consulta-id::23";
const previousEvolution = { text: "Original", professionalName: "Médica Teste", timestamp: "18/11/2026", council: "CRM", registration: "000", specialty: "Clínico Geral" };
const state = { savedMedicalNotes: { [key]: "Original" }, medicalEvolutions: { [key]: [previousEvolution] }, medicalAudits: [] };
const audit = { id: 1, consultationKey: key, action: "Correção pelo Master", changedBy: master.name, userName: master.name };

test("Master opens administrative and clinical modules without a linked medical account", () => {
  const context = { role: master.role, active: true, medicalRecordScope: "all" };
  for (const view of ["Prontuários", "Configurações", "Usuários", "Financeiro", "Estatísticas de Marketing", "Auditoria", "Almoxarifado"]) {
    assert.equal(roleCanAccessView(view, context), true);
    assert.equal(roleCanAccessView(view, { ...context, active: false }), false);
  }
  assert.equal(roleCanUseGlobalSearch(context), true);
  assert.equal(roleCanScheduleAppointments(context), true);
  assert.equal(professionalCanAccessMedicalRecord(undefined, "Outra médica", master.role), true);
  for (const status of ["Agendada", "Aguardando Atendimento", "Finalizada", "Faltou", "Desmarcada pela Clínica"]) {
    assert.equal(mayEditMedicalEvolution(status, { role: master.role }), true);
  }
  assert.equal(clinicStateWriteIsAuthorized({}, { pricingRules: [] }, master), true);
  assert.deepEqual(restrictClinicalRecordState(state, master).savedMedicalNotes, state.savedMedicalNotes);
  assert.deepEqual(restrictClinicalRecordState(state, { ...master, role: "Administrador" }).savedMedicalNotes, {});
});

test("clinical writes by a Master require an audit, retain the original signer and cannot rewrite signed prescriptions", () => {
  const notes = { savedMedicalNotes: { [key]: "Corrigido" } };
  assert.equal(clinicalRecordWriteIsAuthorized(state, notes, master), false);
  assert.equal(clinicalRecordWriteIsAuthorized(state, { ...notes, medicalAudits: [audit] }, master), true);
  assert.equal(clinicalRecordWriteIsAuthorized(state, { ...notes, medicalAudits: [{ ...audit, changedBy: "Outra pessoa" }] }, master), false);
  const update = value => ({ medicalEvolutions: { [key]: [value] }, medicalAudits: [audit] });
  assert.equal(clinicalRecordWriteIsAuthorized(state, update({ ...previousEvolution, text: "Corrigido" }), master), true);
  assert.equal(clinicalRecordWriteIsAuthorized(state, update({ ...previousEvolution, professionalName: master.name }), master), false);
  assert.equal(clinicalRecordWriteIsAuthorized(state, { medicalPrescriptions: { [key]: [] }, medicalAudits: [audit] }, master), false);
});

test("an authenticated administrator can create a Master through the users API", async () => {
  const saved = [];
  const previousEnv = globalThis.__VIVACLIN_ENV__;
  const previousReady = globalThis.__VIVACLIN_AUTH_READY__;
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_ENV__ = { DB: { prepare(query) {
    return { bind(...args) {
      return {
        first: async () => query.includes("FROM auth_sessions")
          ? { id: 1, username: "admin@example.test", display_name: "Administrador Teste", role: "Administrador", must_change_password: 0 }
          : null,
        run: async () => saved.push(args),
      };
    } };
  } } };
  try {
    const response = await POST(new Request("https://vivaclin.example.test/api/users/access", {
      method: "POST", headers: { Cookie: "vivaclin_session=session", "Content-Type": "application/json" },
      body: JSON.stringify({ name: master.name, email: master.username, role: "Master" }),
    }));
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.updated, true);
    assert.equal(typeof result.provisionalPassword, "string");
    assert.deepEqual(saved[0].slice(0, 3), [master.username, master.name, "Master"]);
  } finally {
    globalThis.__VIVACLIN_ENV__ = previousEnv;
    globalThis.__VIVACLIN_AUTH_READY__ = previousReady;
  }
});

test("the historical finalization ends on November 17 and is available only to Master before clinical attendance", () => {
  for (const status of ["Agendada", "Aguardando Chegar", "Aguardando Atendimento"]) {
    assert.equal(mayFinalizeHistoricalConsultation("Master", "2026-11-17", status), true);
    assert.equal(mayFinalizeHistoricalConsultation("Master", "2026-11-18", status), false);
    assert.equal(mayFinalizeHistoricalConsultation("Administrador", "2026-11-17", status), false);
  }
  assert.equal(mayFinalizeHistoricalConsultation("Master", "2026-11-17", "Desmarcada pela Clínica"), false);
});

test("closing a historical appointment records the copied note and audit without changing payment", async () => {
  const sqlite = new DatabaseSync(":memory:");
  const previousEnv = globalThis.__VIVACLIN_ENV__;
  const previousReady = globalThis.__VIVACLIN_AUTH_READY__;
  const historical = { id: 23, patient: "Paciente Teste", date: "2026-11-17", time: "09:00", detail: "Clínico Geral • Médica Teste", status: "Agendada", paid: false };
  sqlite.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER); CREATE TABLE consultas (id INTEGER PRIMARY KEY, status TEXT, data_consulta TEXT, updated_at TEXT, forma_pagamento TEXT)");
  sqlite.prepare("INSERT INTO clinic_state VALUES ('main', ?, '', 1)").run(JSON.stringify({ appointments: [historical] }));
  sqlite.prepare("INSERT INTO consultas VALUES (23, 'Agendada', '2026-11-17', '', 'Pix')").run();
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_ENV__ = { DB: { prepare(query) {
    if (query.includes("FROM auth_sessions")) {
      return { bind: () => ({ first: async () => ({ id: 1, username: master.username, display_name: master.name, role: master.role, must_change_password: 0 }) }) };
    }
    const statement = sqlite.prepare(query);
    const bind = (...args) => ({
      first: async () => statement.get(...args),
      all: async () => ({ results: statement.all(...args) }),
      run: async () => statement.run(...args),
    });
    return { ...bind(), bind };
  } } };
  try {
    const request = new Request("https://vivaclin.example.test", { headers: { Cookie: "vivaclin_session=session" } });
    const payload = {
      appointments: [{ ...historical, status: "Finalizada" }],
      medicalAudits: [{ ...audit, action: "Recomposição histórica e encerramento da consulta pelo Master" }],
    };
    await assert.rejects(writeClinicState(request, payload), /HISTORICAL_FINALIZATION_DENIED/);
    assert.equal(await writeClinicState(request, { attendanceFinalization: {
      mode: "finalize-historical", key, evolution: "Evolução copiada da origem", previousEvolution: "", audit,
    } }), true);
    const row = sqlite.prepare("SELECT status, forma_pagamento FROM consultas WHERE id = 23").get();
    assert.equal(row.status, "Finalizada");
    assert.equal(row.forma_pagamento, "Pix");
    const saved = JSON.parse(sqlite.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get().payload);
    assert.equal(saved.savedMedicalNotes[key], "mr-html-v1:Evolução copiada da origem");
    assert.equal(saved.medicalAudits[0].changedBy, master.name);
  } finally {
    globalThis.__VIVACLIN_ENV__ = previousEnv;
    globalThis.__VIVACLIN_AUTH_READY__ = previousReady;
    sqlite.close();
  }
});
