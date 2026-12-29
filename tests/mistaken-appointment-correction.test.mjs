import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { DELETE, GET, PATCH } from "../app/api/appointments/manage/route.ts";
import { readClinicState } from "../app/auth-server.ts";
import { medicalRecordStorageKey } from "../app/medical-record-storage.ts";

test("only Master can correct an appointment finalized by mistake", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
  const appointment = { date: "2026-11-16", time: "09:00", patient: "Paciente de Teste", detail: "Geriatria • Dra. Teste", status: "Finalizada", paid: true, price: 180, paymentMethod: "Pix", plan: "Particular", consultationType: "Consulta" };
  const key = medicalRecordStorageKey(appointment);
  const snapshot = {
    appointments: [appointment],
    professionals: [{ id: 9, name: "Dra. Teste", active: true, isDoctor: true, specialty: "Geriatria" }],
    configItems: { "Convênios": [{ name: "Sindi-Asseio", active: true }] },
    pricingRules: [{ plan: "Sindi-Asseio", specialty: "Geriatria", mode: "fixed", value: 133, active: true }],
  };
  db.prepare("INSERT INTO clinic_state VALUES ('main', ?, '2026-11-20T12:00:00Z', 1)").run(JSON.stringify(snapshot));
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
  const payload = { action: "reopen-mistaken-appointment", key, date: "2026-11-23", time: "09:00", plan: "Sindi-Asseio", reason: "Atendimento não realizado." };
  const request = body => new Request("https://vivaclin.example.test/api/appointments/manage", {
    method: "PATCH", headers: { Cookie: "vivaclin_session=session", "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  try {
    assert.equal((await PATCH(request(payload))).status, 403);
    role = "Master";
    assert.equal((await PATCH(request({ ...payload, time: "02:00" }))).status, 409);
    assert.equal((await PATCH(request(payload))).status, 409);
    const response = await PATCH(request({ ...payload, confirmPaidCorrection: true }));
    assert.equal(response.status, 200);
    const loaded = await readClinicState(request(payload));
    assert.equal(loaded.payload.appointments.length, 1);
    const corrected = loaded.payload.appointments[0];
    assert.equal(corrected.status, "Agendada");
    assert.equal(corrected.date, "2026-11-23");
    assert.equal(corrected.plan, "Sindi-Asseio");
    assert.equal(corrected.price, 133);
    assert.equal(corrected.paid, false);
    assert.match(loaded.payload.administrativeAudits["Consultas e agenda"][0].detail, /Pago, baixa retirada/);
    assert.equal(loaded.payload.administrativeAudits["Consultas e agenda"].length, 1);
    db.prepare("UPDATE clinic_state SET payload = ? WHERE state_key = 'main'").run(JSON.stringify({
      ...snapshot,
      savedMedicalNotes: { [key]: "Evolução registrada" },
      medicalEvolutions: { [key]: [{ text: "Complemento", professionalName: "Dra. Teste" }] },
    }));
    const keep = { ...payload, action: "correct-finalized-appointment", date: "2026-11-18", time: "09:30", reason: "Corrigir dados administrativos." };
    role = "Administrador";
    assert.equal((await PATCH(request(keep))).status, 403);
    role = "Master";
    assert.equal((await PATCH(request({ ...payload, confirmPaidCorrection: true }))).status, 409);
    assert.equal((await PATCH(request(keep))).status, 409);
    assert.equal((await PATCH(request({ ...keep, confirmPaidCorrection: true }))).status, 200);
    const preserved = (await readClinicState(request(keep))).payload;
    const [record] = preserved.appointments;
    const correctedKey = medicalRecordStorageKey(record);
    assert.equal(record.status, "Finalizada");
    assert.equal(record.plan, "Sindi-Asseio");
    assert.equal(record.date, keep.date);
    assert.equal(record.time, keep.time);
    assert.equal(record.price, 133);
    assert.equal(record.paid, false);
    assert.equal(record.paymentMethod, undefined);
    assert.match(preserved.savedMedicalNotes[correctedKey], /Evolução registrada/);
    assert.equal(preserved.medicalEvolutions[correctedKey][0].professionalName, "Dra. Teste");
    assert.match(preserved.administrativeAudits["Consultas e agenda"][0].detail, /Consulta mantida finalizada/);

    const valid = { ...appointment, time: "08:30", paid: false };
    db.prepare("UPDATE clinic_state SET payload = ? WHERE state_key = 'main'").run(JSON.stringify({
      ...snapshot, appointments: [valid, appointment],
      savedMedicalNotes: { [key]: "Registro clínico preservado" },
      medicalEvolutions: { [key]: [{ text: "Complemento preservado" }] },
    }));
    const annul = { ...payload, action: "annul-finalized-appointment", date: appointment.date,
      time: appointment.time, plan: appointment.plan, reason: "Consulta duplicada." };
    role = "Administrador";
    assert.equal((await PATCH(request(annul))).status, 403);
    role = "Master";
    assert.equal((await PATCH(request(annul))).status, 409);
    assert.equal((await PATCH(request({ ...annul, confirmPaidCorrection: true, time: valid.time }))).status, 409);
    assert.equal((await PATCH(request({ ...annul, confirmPaidCorrection: true }))).status, 200);
    const annulled = (await readClinicState(request(annul))).payload;
    assert.equal(annulled.appointments.find(item => item.time === valid.time).status, "Finalizada");
    assert.equal(annulled.appointments.find(item => item.time === appointment.time).status, "Anulada");
    assert.equal(annulled.appointments.find(item => item.time === appointment.time).price, 0);
    assert.equal(annulled.appointments.find(item => item.time === appointment.time).paid, false);
    assert.equal(annulled.savedMedicalNotes[key], "Registro clínico preservado");
    assert.equal(annulled.medicalEvolutions[key][0].text, "Complemento preservado");
    const annulAudit = annulled.administrativeAudits["Consultas e agenda"][0];
    assert.equal(annulAudit.title, "Consulta finalizada anulada pelo Master");
    assert.equal(annulAudit.user, "Usuário autorizado");
    assert.ok(Number.isFinite(Date.parse(annulAudit.when)));
    assert.match(annulAudit.detail, /Consulta duplicada/);
    assert.equal((await DELETE(new Request("https://vivaclin.example.test/api/appointments/manage", {
      method: "DELETE", headers: { Cookie: "vivaclin_session=session", "Content-Type": "application/json" },
      body: JSON.stringify(appointment),
    }))).status, 409);

    const initial = { ...valid, id: 21 };
    const scheduled = { ...appointment, id: 22, date: "2026-11-26", status: "Agendada", consultationType: "Retorno", returnReferenceKey: "id:21" };
    db.prepare("UPDATE clinic_state SET payload = ? WHERE state_key = 'main'").run(JSON.stringify({
      ...snapshot, appointments: [initial, scheduled],
    }));
    const ask = { action: "request-portal-return", key: "id:22", reason: "Paciente solicitou outra data." };
    role = "Profissional";
    assert.equal((await PATCH(request(ask))).status, 403);
    role = "Usuário";
    assert.equal((await PATCH(request(ask))).status, 200);
    const approve = { action: "authorize-portal-return", key: "id:21" };
    assert.equal((await PATCH(request(approve))).status, 403);
    role = "Master";
    const listing = await GET(request({}));
    const { requests } = await listing.json();
    assert.equal(requests[0].reason, ask.reason);
    assert.equal(requests[0].rescheduleKey, "id:22");
    assert.equal((await PATCH(request(approve))).status, 200);
    const storedApproval = JSON.parse(db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get().payload);
    assert.equal(storedApproval.portalReturnRequests["id:21"], undefined);
    assert.match(storedApproval.doctorReturnAuthorizations["id:21"].detail, /Paciente solicitou outra data/);

  } finally {
    globalThis.__VIVACLIN_SUPABASE_DB__ = previousDb;
    globalThis.__VIVACLIN_ENV__ = previousEnv;
    globalThis.__VIVACLIN_AUTH_READY__ = previousReady;
    db.close();
  }
});
