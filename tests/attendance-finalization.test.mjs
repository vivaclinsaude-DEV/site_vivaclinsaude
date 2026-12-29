import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { writeClinicState } from "../app/auth-server.ts";
import { medicalRecordPlainText } from "../app/medical-record-rich-text.ts";

for (const hasStructuredRow of [true, false]) {
test(hasStructuredRow
  ? "finalization confirms the structured status and merges only the selected consultation and evolution"
  : "finalization supports a legacy numeric consultation stored only in clinic_state", async () => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER); CREATE TABLE consultas (id INTEGER PRIMARY KEY, status TEXT, updated_at TEXT, forma_pagamento TEXT, data_consulta TEXT)");
  const appointment = { id: 7, patient: "Paciente Teste", date: "2026-11-20", time: "09:00", detail: "Clínico Geral • Dra. Teste", status: "Em atendimento", paid: true };
  const other = { ...appointment, id: 8, time: "10:00", status: "Desmarcada pela Clínica" };
  const professionals = [{ name: "Dra. Teste", email: "medica@example.test", active: true, isDoctor: true, registration: "01234", council: "CRM", specialty: "Clínico Geral" }];
  const state = { appointments: [appointment, other], professionals, savedMedicalNotes: { "consulta-id::8": "Outra evolução" } };
  state.existingHistory = "x".repeat(2_200_000);
  sqlite.prepare("INSERT INTO clinic_state VALUES ('main', ?, '2026-11-20T12:00:00Z', 1)").run(JSON.stringify(state));
  if (hasStructuredRow) sqlite.exec("INSERT INTO consultas VALUES (7, 'Em atendimento', '', 'Pix', '2026-11-20')");
  const previousDb = globalThis.__VIVACLIN_SUPABASE_DB__;
  const previousEnv = globalThis.__VIVACLIN_ENV__;
  const previousReady = globalThis.__VIVACLIN_AUTH_READY__;
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_ENV__ = undefined;
  let actorRole = "Profissional";
  globalThis.__VIVACLIN_SUPABASE_DB__ = { prepare(query) {
    if (query.includes("FROM auth_sessions")) {
      return { bind: () => ({ first: async () => ({ id: 1, username: professionals[0].email, display_name: "Dra. Teste", role: actorRole, must_change_password: 0 }) }) };
    }
    const statement = sqlite.prepare(query);
    const bind = (...args) => ({
      first: async () => statement.get(...args),
      all: async () => ({ results: statement.all(...args) }),
    });
    return { ...bind(), bind };
  } };
  const request = new Request("https://vivaclin.example.test", { headers: { Cookie: "vivaclin_session=session" } });
  const target = { key: "consulta-id::7", previousEvolution: "", evolution: "Evolução digitada", audit: { id: 10, consultationKey: "consulta-id::7", timestamp: "20/11/2026, 10:00" } };
  try {
    await assert.rejects(writeClinicState(request, { attendanceFinalization: { ...target, evolution: "" } }), /ATTENDANCE_EVOLUTION_REQUIRED/);
    assert.equal(await writeClinicState(request, { attendanceFinalization: { ...target, mode: "save-evolution" } }), true);
    if (hasStructuredRow) assert.equal(sqlite.prepare("SELECT status FROM consultas WHERE id = 7").get().status, "Em atendimento");
    await assert.rejects(writeClinicState(request, { attendanceFinalization: {
      ...target, evolution: "Texto concorrente", audit: { ...target.audit, id: 12 },
    } }), /ATTENDANCE_EVOLUTION_CONFLICT/);
    assert.equal(await writeClinicState(request, { attendanceFinalization: { ...target, previousEvolution: target.evolution, audit: { ...target.audit, id: 11 } } }), true);
    assert.equal(await writeClinicState(request, { attendanceFinalization: target }), true);
    if (hasStructuredRow) {
      sqlite.exec("UPDATE consultas SET status = 'Aguardando Chegar' WHERE id = 7");
      assert.equal(await writeClinicState(request, { attendanceFinalization: target }), true);
    } else {
      actorRole = "Master";
      await writeClinicState(request, { appointments: [{ ...appointment, status: "Aguardando Chegar", paid: false }, other] });
      const booking = { patient: "Agendamento de outra sessão", date: "2026-11-24", time: "11:00", detail: appointment.detail, status: "Agendada" };
      await writeClinicState(request, { appointments: [booking] });
      await writeClinicState(request, { appointments: [other] });
      const readState = () => JSON.parse(sqlite.prepare("SELECT payload FROM clinic_state").get().payload);
      assert.deepEqual(readState().appointments.find(item => item.patient === booking.patient), booking);
      const moved = { ...booking, time: "12:00" };
      await writeClinicState(request, { appointments: [moved], appointmentReplacement: {
        previousKey: `${booking.date}-${booking.time}-${booking.patient}-Dra. Teste`,
        nextKey: `${moved.date}-${moved.time}-${moved.patient}-Dra. Teste`,
      } });
      assert.deepEqual(readState().appointments.filter(item => item.patient === booking.patient), [moved]);
    }
    const result = JSON.parse(sqlite.prepare("SELECT payload FROM clinic_state").get().payload);
    assert.equal(result.appointments.find(item => item.id === 7).status, "Finalizada");
    assert.equal(result.appointments.find(item => item.id === 7).paid, true);
    assert.deepEqual(result.appointments.find(item => item.id === 8), other);
    assert.equal(result.savedMedicalNotes["consulta-id::8"], "Outra evolução");
    assert.equal(medicalRecordPlainText(result.savedMedicalNotes["consulta-id::7"]), "Evolução digitada");
    assert.equal(result.medicalAudits.length, 2);
    assert.equal(result.existingHistory.length, 2_200_000);
    assert.equal(result.medicalAudits[0].changedBy, "Dra. Teste");
    const row = sqlite.prepare("SELECT status, forma_pagamento FROM consultas WHERE id = 7").get();
    if (hasStructuredRow) {
      assert.equal(row.status, "Finalizada");
      assert.equal(row.forma_pagamento, "Pix");
    } else {
      assert.equal(row, undefined);
    }
  } finally {
    globalThis.__VIVACLIN_SUPABASE_DB__ = previousDb;
    globalThis.__VIVACLIN_ENV__ = previousEnv;
    globalThis.__VIVACLIN_AUTH_READY__ = previousReady;
    sqlite.close();
  }
});
}
