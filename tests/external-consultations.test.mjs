import { DatabaseSync } from "node:sqlite";
import { externalConsultationsMonth, readClinicState, writeClinicState } from "../app/auth-server.ts";
import { pricingDateInSaoPaulo } from "../app/consultation-price-validity.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { externalConsultationDoctor, isExternalBookingProfessional, showExternalBookingClassification, isExternalConsultationPlan, isExternalConsultation, parseExternalPayment, structuredConsultationPlan } from "../app/external-consultations.ts";
import { publicBookingCatalog } from "../app/public-booking.ts";
import { mergeProfessionalsWithPersistedState } from "../app/clinic-state-merge.ts";

const professional = { id: 97011, name: "Dra. Danielle Lima da Costa", email: "danielle@example.test", active: true, isDoctor: true, registration: "CRM-MG 97775" };
const account = { name: professional.name, email: professional.email };

test("an omitted structured plan preserves the explicit external classification for the same consultation", () => {
  assert.equal(structuredConsultationPlan(null, null, "  consultas externas "), "Consultas Externas");
  assert.equal(structuredConsultationPlan(" ", null, "Consultas Externas"), "Consultas Externas");
  assert.equal(structuredConsultationPlan(null, null, "Particular"), "Particular");
  assert.equal(structuredConsultationPlan(null, null, undefined), "Particular");
  assert.equal(structuredConsultationPlan("Particular", null, "Consultas Externas"), "Particular");
  assert.equal(structuredConsultationPlan(null, "Convênio fictício", "Consultas Externas"), "Convênio fictício");
  assert.equal(structuredConsultationPlan("Consultas Externas", null, "Particular"), "Consultas Externas");
});

test("clinic state restores only the matching consultation's explicit external classification", async () => {
  const date = "2026-12-21";
  const appointment = { id: 41, date, time: "14:30", patient: "Paciente fictício A", detail: "Clínico Geral • Profissional fictício", plan: "Consultas Externas", status: "Agendada" };
  const rows = [
    { id: 41, data_consulta: date, hora_consulta: "14:30:00", paciente_nome_snapshot: appointment.patient, especialidade_snapshot: "Clínico Geral", profissional_snapshot: "Profissional fictício", status: "Finalizada", tipo_convenio: null },
    { id: 42, data_consulta: date, hora_consulta: "15:00:00", paciente_nome_snapshot: "Paciente fictício B", especialidade_snapshot: "Clínico Geral", profissional_snapshot: "Profissional fictício", status: "Agendada", tipo_convenio: null },
  ];
  const previous = { db: globalThis.__VIVACLIN_SUPABASE_DB__, env: globalThis.__VIVACLIN_ENV__, ready: globalThis.__VIVACLIN_AUTH_READY__ };
  globalThis.__VIVACLIN_ENV__ = undefined;
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_SUPABASE_DB__ = {
    prepare(query) {
      if (query.includes("FROM auth_sessions")) {
        return { bind: () => ({ first: async () => ({ id: 1, username: "teste@example.test", display_name: "Conta fictícia", role: "Master", must_change_password: 0 }) }) };
      }
      if (/FROM consultas\b/.test(query)) return { all: async () => ({ results: rows }) };
      return { first: async () => null, all: async () => ({ results: [] }) };
    },
  };
  try {
    const request = new Request("http://127.0.0.1/api/clinic-state", { headers: { Cookie: "vivaclin_session=session" } });
    const snapshot = { payload: JSON.stringify({ appointments: [appointment] }), updated_at: "2026-12-19T12:00:00Z" };
    const state = await readClinicState(request, [], snapshot, true, true);
    assert.deepEqual(state.payload.appointments.map(({ id, plan, status }) => [id, plan, status]), [
      [41, "Consultas Externas", "Finalizada"], [42, "Particular", "Agendada"],
    ]);
    rows[0].tipo_convenio = "Convênio fictício";
    const explicit = await readClinicState(request, [], snapshot, true, true);
    assert.equal(explicit.payload.appointments.find(item => item.id === 41).plan, "Convênio fictício");
  } finally {
    globalThis.__VIVACLIN_SUPABASE_DB__ = previous.db;
    globalThis.__VIVACLIN_ENV__ = previous.env;
    globalThis.__VIVACLIN_AUTH_READY__ = previous.ready;
  }
});

test("the fiscal plan is internal and is omitted from the public booking catalog", () => {
  assert.equal(isExternalConsultationPlan("  consultas   EXTERNAS "), true);
  const catalog = publicBookingCatalog({ configItems: { "Convênios": [
    { name: "Consultas Externas", active: true }, { name: "Du Benefícios", active: true },
  ] } });
  assert.deepEqual(catalog.plans, ["Particular", "Du Benefícios"]);
});

test("a fiscal entry requires the registered account of one active authorized doctor", () => {
  assert.equal(externalConsultationDoctor([professional], account)?.id, "danielle");
  const juliana = { ...professional, id: 97012, name: "Dra. Juliana Coimbra de Mendonça", registration: "100919" };
  assert.equal(externalConsultationDoctor([juliana], account)?.id, "juliana");
  assert.equal(externalConsultationDoctor([professional, juliana], account), undefined);
  assert.equal(externalConsultationDoctor([professional], { ...account, email: "another@example.test" }), undefined);
  assert.equal(externalConsultationDoctor([{ ...professional, registration: "12345" }], account), undefined);
  assert.equal(externalConsultationDoctor([{ ...professional, active: false }], account), undefined);
  assert.equal(externalConsultationDoctor([{ ...professional, id: undefined, name: "Outra médica" }], account), undefined);
  assert.equal(isExternalBookingProfessional([professional, juliana], professional.name, juliana.id), false);
  assert.equal(isExternalBookingProfessional([{ ...professional, registration: "CRM-SP 97775" }], professional.name, professional.id), false);
  assert.equal(isExternalBookingProfessional([{ ...professional, registration: "" }], professional.name, professional.id), false);
  const [merged] = mergeProfessionalsWithPersistedState([professional], [{ ...professional, council: "", registration: "" }]);
  assert.equal(isExternalBookingProfessional([merged], professional.name, professional.id), true);
});

test("external confirmation requires an identified appointment, payment method and positive whole cents", () => {
  const input = { id: "c4e24823-f197-4dc2-9b45-ae9dfa156294", checkIn: true, amountCents: 18701, paymentMethod: " Pix " };
  assert.deepEqual(parseExternalPayment(input), { ...input, paymentMethod: "Pix" });
  for (const invalid of [{ checkIn: "true" }, { id: "123" }, { paymentMethod: "" }, { amountCents: 0 }, { amountCents: 1.8 }]) {
    assert.equal(parseExternalPayment({ ...input, ...invalid }), null);
  }
});

test("a confirmed external payment advances check-in and becomes one fiscal receipt", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
  const date = pricingDateInSaoPaulo();
  const id = "a404284e-1779-4270-9308-03aaa8f8c420";
  const appointment = {
    externalFiscalId: id, plan: "Consultas Externas", patient: "Paciente fictício", date, time: "09:00",
    detail: `Clínico Geral • ${professional.name}`, status: "Aguardando Chegar", price: 0, paid: false,
  };
  const juliana = { ...professional, id: 97012, name: "Juliana fictícia", email: "juliana@example.test", registration: "CRM/MG 100919" };
  const other = { ...professional, id: 97013, name: "Profissional fictício", registration: "CRM/MG 12345" };
  const clinic = { appointments: [appointment], professionals: [{ ...professional, council: "CRM/MG", registration: "CRM-MG: nº 97.775" }, juliana, other],
    configItems: { "Convênios": [{ name: "Consultas Externas", active: true }, { name: "Fácil Consulta", active: true }, { name: "Outro", active: true }] },
  };
  db.prepare("INSERT INTO clinic_state VALUES ('main', ?, ?, 1)").run(JSON.stringify(clinic), new Date().toISOString());
  const previous = {
    db: globalThis.__VIVACLIN_SUPABASE_DB__, env: globalThis.__VIVACLIN_ENV__, ready: globalThis.__VIVACLIN_AUTH_READY__,
  };
  let username = "recepcao@example.test";
  let role = "Usuário";
  globalThis.__VIVACLIN_ENV__ = undefined;
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_SUPABASE_DB__ = {
    prepare(query) {
      if (query.includes("FROM auth_sessions")) {
        return { bind: () => ({ first: async () => ({ id: 1, username, display_name: username, role, must_change_password: 0 }) }) };
      }
      if (/FROM (pacientes|consultas|profissionais|auth_users)\b/.test(query)) return { all: async () => ({ results: [] }) };
      const statement = db.prepare(query);
      const bind = (...args) => ({ first: async () => statement.get(...args), all: async () => ({ results: statement.all(...args) }) });
      return { ...bind(), bind };
    },
  };
  const request = new Request("https://vivaclin.example.test/api/clinic-state", { headers: { Cookie: "vivaclin_session=session" } });
  const payment = { id, checkIn: true, amountCents: 18500, paymentMethod: "Pix" };
  try {
    await assert.rejects(writeClinicState(request, { externalPaymentConfirmation: payment }), /STATE_ACCESS_DENIED/);
    username = professional.email;
    role = "Profissional";
    await assert.rejects(writeClinicState(request, { externalPaymentConfirmation: { ...payment, checkIn: false } }), /EXTERNAL_PAYMENT_INVALID/);
    assert.equal(await writeClinicState(request, { externalPaymentConfirmation: payment }), true);
    assert.equal(await writeClinicState(request, { externalPaymentConfirmation: payment }), true);
    await assert.rejects(writeClinicState(request, { externalPaymentConfirmation: { ...payment, amountCents: 19000 } }), /EXTERNAL_PAYMENT_ALREADY_CONFIRMED/);
    const snapshot = JSON.parse(db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get().payload);
    assert.equal(snapshot.appointments[0].status, "Aguardando Atendimento");
    assert.equal(snapshot.appointments[0].paid, false);
    assert.equal(snapshot.appointments[0].price, 0);
    const report = await externalConsultationsMonth(request, date.slice(0, 7));
    assert.equal(report.records.length, 1);
    assert.equal(report.records[0].amountCents, 18500);
    assert.equal(report.records[0].paymentMethod, "Pix");

    username = "gestao@example.test";
    role = "Master";
    const newBooking = (doctor, time) => ({
      ...appointment, externalFiscalId: crypto.randomUUID(), time,
      patient: `Paciente fictício ${doctor.id}`,
      detail: `Clínico Geral • ${doctor.name}`, professionalId: doctor.id,
      status: "Agendada", consultationType: "Consulta", modality: "Presencial",
    });
    const newBookings = [newBooking(professional, "14:00"), newBooking(juliana, "15:00")];
    await assert.rejects(writeClinicState(request, { appointments: [...snapshot.appointments, newBooking(other, "16:00")] }), /EXTERNAL_CONSULTATION_INVALID/);
    await assert.rejects(writeClinicState(request, { appointments: [...snapshot.appointments, { ...newBookings[0], professionalId: juliana.id }] }), /EXTERNAL_CONSULTATION_INVALID/);
    assert.equal(await writeClinicState(request, { appointments: [...snapshot.appointments, ...newBookings] }), true);
    const reloaded = await readClinicState(request, undefined, undefined, true, true);
    assert.deepEqual(reloaded.payload.appointments.filter(item => /1[45]:00/.test(item.time)).map(item => [item.professionalId, item.plan, item.price]),
      [[professional.id, "Consultas Externas", 0], [juliana.id, "Consultas Externas", 0]]);
    const easy = [
      { ...newBooking(professional, "16:00"), patient: "Externa fictícia A", plan: "Fácil Consulta", price: 200, transferAmount: 140 },
      { ...newBooking(juliana, "17:00"), patient: "Externa fictícia B", plan: "Fácil Consulta", price: 300, transferAmount: 210 },
    ];
    const stored = reloaded.payload.appointments;
    // The new classification must not depend on activating the legacy plan.
    const settingsFixture = JSON.parse(db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get().payload);
    settingsFixture.configItems["Convênios"].find(item => item.name === "Consultas Externas").active = false;
    const easyPlan = settingsFixture.configItems["Convênios"].find(item => item.name === "Fácil Consulta");
    easyPlan.active = false;
    db.prepare("UPDATE clinic_state SET payload = ? WHERE state_key = 'main'").run(JSON.stringify(settingsFixture));
    await assert.rejects(writeClinicState(request, { appointments: [...stored, easy[0]] }), /EXTERNAL_CONSULTATION_INVALID/);
    easyPlan.active = true;
    db.prepare("UPDATE clinic_state SET payload = ? WHERE state_key = 'main'").run(JSON.stringify(settingsFixture));
    await assert.rejects(writeClinicState(request, { appointments: [...stored, { ...easy[0], plan: "Outro" }] }), /EXTERNAL_CONSULTATION_INVALID/);
    await assert.rejects(writeClinicState(request, { appointments: [...stored, { ...easy[0], professionalId: other.id }] }), /EXTERNAL_CONSULTATION_INVALID/);
    await assert.rejects(writeClinicState(request, { appointments: [...stored, { ...easy[0], consultationType: "Retorno" }] }), /EXTERNAL_CONSULTATION_INVALID/);
    const clinical = { ...newBooking(professional, "18:00"), plan: "Fácil Consulta", externalFiscalId: undefined,
      patient: "Clínica fictícia", price: 120, transferAmount: 84 };
    assert.equal(await writeClinicState(request, { appointments: [...stored, ...easy, clinical] }), true);
    let latest = (await readClinicState(request, undefined, undefined, true, true)).payload.appointments;
    assert.deepEqual(latest.filter(item => item.plan === "Fácil Consulta" && isExternalConsultation(item)).map(item => [item.professionalId, item.plan, item.price, item.transferAmount, item.paid]),
      [[professional.id, "Fácil Consulta", 0, 0, false], [juliana.id, "Fácil Consulta", 0, 0, false]]);
    await assert.rejects(writeClinicState(request, { appointments: latest.map(item => item.externalFiscalId === easy[0].externalFiscalId ? { ...item, externalFiscalId: undefined } : item) }), /EXTERNAL_CONSULTATION_INVALID/);
    await assert.rejects(writeClinicState(request, { appointments: latest.map(item => item.externalFiscalId === easy[0].externalFiscalId ? { ...item, plan: "Consultas Externas" } : item) }), /EXTERNAL_CONSULTATION_INVALID/);
    const savedClinic = latest.find(item => item.patient === clinical.patient);
    assert.equal(savedClinic.price, 120);
    assert.equal(savedClinic.transferAmount, 84);
    assert.equal(isExternalConsultation(savedClinic), false);
    await assert.rejects(writeClinicState(request, { appointments: latest.map(item => item.patient === clinical.patient ? { ...item, externalFiscalId: crypto.randomUUID() } : item) }), /EXTERNAL_CONSULTATION_INVALID/);
    // Synthetic fixture: advance both to the check-in step without touching any production data.
    const fixture = JSON.parse(db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get().payload);
    fixture.appointments = fixture.appointments.map(item => item.plan === "Fácil Consulta" ? { ...item, status: "Aguardando Chegar" } : item);
    db.prepare("UPDATE clinic_state SET payload = ? WHERE state_key = 'main'").run(JSON.stringify(fixture));
    username = professional.email;
    role = "Profissional";
    const easyPayment = { id: easy[0].externalFiscalId, amountCents: 20000, checkIn: true, paymentMethod: "Pix" };
    await assert.rejects(writeClinicState(request, { externalPaymentConfirmation: { ...easyPayment, id: easy[1].externalFiscalId } }), /STATE_ACCESS_DENIED/);
    assert.equal(await writeClinicState(request, { externalPaymentConfirmation: easyPayment }), true);
    assert.equal((await externalConsultationsMonth(request, date.slice(0, 7))).records.reduce((total, item) => total + item.amountCents, 0), 38500);
    username = juliana.email;
    assert.equal(await writeClinicState(request, { externalPaymentConfirmation: { ...easyPayment, id: easy[1].externalFiscalId, amountCents: 30000 } }), true);
    const julianaReport = await externalConsultationsMonth(request, date.slice(0, 7));
    assert.deepEqual(julianaReport.records.map(item => [item.doctorId, item.amountCents]), [["juliana", 30000]]);
  } finally {
    globalThis.__VIVACLIN_SUPABASE_DB__ = previous.db;
    globalThis.__VIVACLIN_ENV__ = previous.env;
    globalThis.__VIVACLIN_AUTH_READY__ = previous.ready;
    db.close();
  }
});

test("Fácil Consulta remains clinical unless its explicit fiscal identity is present", () => {
  const fiscalId = "c4e24823-f197-4dc2-9b45-ae9dfa156294";
  assert.equal(isExternalConsultation({ plan: "Fácil Consulta" }), false);
  assert.equal(isExternalConsultation({ plan: " FACIL CONSULTA ", externalFiscalId: fiscalId }), true);
  assert.equal(isExternalConsultation({ plan: "Particular", externalFiscalId: fiscalId }), false);
  assert.equal(isExternalConsultation({ plan: "Fácil Consulta", externalFiscalId: "invalid" }), false);
  assert.equal(isExternalConsultation({ plan: "Consultas Externas" }), true);
  assert.equal(structuredConsultationPlan(null, null, "Fácil Consulta"), "Fácil Consulta");
});

test("both doctors expose the same classification; valid CRM formats authorize only their own ledger", () => {
  const juliana = { ...professional, id: 97012, name: "Dra. Juliana Coimbra de Mendonça", email: "juliana@example.test", council: "CRM/MG", registration: "100.919/MG" };
  const cases = [
    { council: "CRM/MG", registration: "97775" },
    { council: "CRM/MG", registration: "97.775" },
    { council: "CRM", registration: "CRM-MG: nº 97.775" },
    { council: "CRM/MG", registration: "CRM MG 97.775 (MG)" },
    { council: "CRM/MG", registration: "97.775 - MG" },
    { council: "CRM-MG 97.775", registration: "" },
    { council: "CRM-MG 97775", registration: "97.775" },
    { council: "Conselho Regional de Medicina de Minas Gerais", registration: "97775" },
  ];
  for (const fields of cases) {
    const danielle = { ...professional, ...fields };
    const records = [danielle, juliana];
    assert.equal(showExternalBookingClassification(records, danielle.name, danielle.id), true, JSON.stringify(fields));
    assert.equal(isExternalBookingProfessional(records, danielle.name, danielle.id), true, JSON.stringify(fields));
    assert.equal(externalConsultationDoctor(records, account)?.id, "danielle");
    assert.equal(showExternalBookingClassification(records, juliana.name, juliana.id), true);
    assert.equal(isExternalBookingProfessional(records, juliana.name, juliana.id), true);
    assert.equal(externalConsultationDoctor(records, juliana)?.id, "juliana");
  }
  for (const fields of [
    { council: "CRM/MG", registration: "" },
    { council: "CRM-SP", registration: "97775" },
    { council: "CRP/MG", registration: "97775" },
    { council: "CRM/MG", registration: "CRM-SP 97.775" },
    { council: "CRM/MG", registration: "12345" },
    { council: "CRM-MG 100919", registration: "97775" },
  ]) {
    const incomplete = { ...professional, ...fields };
    assert.equal(showExternalBookingClassification([incomplete], incomplete.name, incomplete.id), true);
    assert.equal(isExternalBookingProfessional([incomplete], incomplete.name, incomplete.id), false, JSON.stringify(fields));
    assert.equal(externalConsultationDoctor([incomplete], account), undefined);
  }
  const alias = { ...professional, name: "Dra. Danielle Lima Costa", council: "CRM/MG", registration: "" };
  assert.equal(showExternalBookingClassification([alias], alias.name, alias.id), true);
  assert.equal(isExternalBookingProfessional([alias], alias.name, alias.id), false);
  const other = { ...professional, name: "Outra médica", council: "CRM/MG", registration: "12345" };
  assert.equal(showExternalBookingClassification([other], other.name, other.id), false);
  assert.equal(showExternalBookingClassification([{ ...professional, active: false }], professional.name, professional.id), false);
});
