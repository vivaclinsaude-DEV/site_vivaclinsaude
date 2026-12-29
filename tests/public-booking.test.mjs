import test from "node:test";
import assert from "node:assert/strict";
import { calculateBookingDiscount, effectivePricingRule, patientEligibleForBookingDiscount } from "../app/consultation-price-validity.ts";
import { portalInsuranceDisplayName } from "../app/portal-insurance.ts";
import { publicAvailableTimes, publicBookingCatalog, publicBookingPrice, publicReturnIsEligible, publicReturnReference } from "../app/public-booking.ts";

const state = {
  professionals: [
    { name: "Dra. Danielle Costa", specialty: "Clínico Geral e Gastroenterologia", active: true },
    { name: "Dra. Juliana Coimbra", specialty: "Clínico Geral • Geriatria • Reumatologia", active: true },
    { name: "Profissional inativo", specialty: "Geriatria", active: false },
  ],
  configItems: {
    Especialidades: [
      { name: "Clínico Geral — 30 min", active: true },
      { name: "Gastroenterologia — 30 min", active: true },
      { name: "Geriatria — 30 min", active: true },
      { name: "Reumatologia — 30 min", active: true },
    ],
    Convênios: [{ name: "Particular", active: true }, { name: "IPSM", active: true }, { name: "Du Benefícios", active: true }, { name: "Tríade Calistenia", active: true }, { name: "Projeto Silvinha Dudu", active: true }, { name: "Inativo", active: false }],
    "Como conheceu a clínica?": [{ name: "Google", active: true }, { name: "Indicação", active: true }, { name: "Desativado", active: false }],
  },
  consultationIntervals: {
    "Clínico Geral": { startTime: "08:00", endTime: "10:00", intervalMinutes: 30, returnIntervalMinutes: 20 },
  },
  pricingRules: [
    { plan: "Particular", specialty: "Clínico Geral", mode: "fixed", value: 150, active: true },
    { plan: "IPSM", specialty: "Especialidades médicas", mode: "fixed", value: 133, active: true },
  ],
  appointments: [
    { date: "2026-11-03", time: "08:30", patient: "Ana", detail: "Clínico Geral • Dra. Danielle Costa", status: "Agendada" },
  ],
  scheduleBlocks: [{ id: 1, professional: "Dra. Danielle Costa", type: "Intervalo de horário", startDate: "2026-11-03", endDate: "2026-11-03", startTime: "09:00", endTime: "09:30", reason: "Reunião", createdBy: "Admin", createdAt: "2026-10-15", status: "Bloqueada" }],
};

test("public catalog exposes only active professionals and their registered specialties", () => {
  const catalog = publicBookingCatalog(state);
  assert.deepEqual(catalog.plans, ["Particular", "Du Benefícios", "Tríade Calistenia"]);
  assert.deepEqual(catalog.insurancePlans, ["Du Benefícios", "Tríade Calistenia"]);
  assert.deepEqual(catalog.acquisitionSources, ["Google", "Indicação"]);
  assert.equal(catalog.prices["Clínico Geral"].Particular, 150);
  assert.equal(catalog.prices["Clínico Geral"].IPSM, undefined);
  assert.equal(catalog.professionals.some(item => item.name === "Profissional inativo"), false);
  assert.deepEqual(catalog.professionals.find(item => item.name === "Dra. Danielle Costa")?.specialties, ["Clínico Geral", "Gastroenterologia"]);
});

test("the internal Vivaclin account is excluded from public booking", () => {
  const internal = [
    { name: "Sistema Vivaclin", specialty: "Clínico Geral" },
    { name: "Sistema da clínica", email: " Sistema@VivaclinSaude.com.br ", specialty: "Clínico Geral" },
    { name: "sistema@vivaclin", specialty: "Clínico Geral" },
  ];
  const config = { ...state, professionals: [...state.professionals, ...internal] };
  assert.deepEqual(publicBookingCatalog(config).professionals, publicBookingCatalog(state).professionals);
  for (const account of internal) {
    assert.deepEqual(publicAvailableTimes(config, "Clínico Geral", account.name, "2026-11-03"), []);
  }
});

test("public availability removes booked and blocked periods", () => {
  assert.deepEqual(publicAvailableTimes(state, "Clínico Geral", "Dra. Danielle Costa", "2026-11-03"), ["08:00", "09:30"]);
});

test("public availability rejects a professional outside the selected specialty", () => {
  assert.deepEqual(publicAvailableTimes(state, "Geriatria", "Dra. Danielle Costa", "2026-11-03"), []);
});

test("public prices show estimates but never expose the IPSM amount to the patient", () => {
  assert.deepEqual(publicBookingPrice(state, "Clínico Geral", "Particular", "Consulta"), { amount: 150, patientVisible: true, label: "Valor estimado da consulta." });
  assert.deepEqual(publicBookingPrice(state, "Clínico Geral", "IPSM", "Consulta"), { amount: 133, patientVisible: false, label: "Pagamento realizado diretamente pelo IPSM." });
  assert.equal(publicBookingPrice(state, "Clínico Geral", "Particular", "Retorno").amount, 0);
});

test("public return booking requires a completed consultation with the same professional within 30 days", () => {
  const returnState = {
    ...state,
    appointments: [{ date: "2026-10-20", time: "09:00", patient: "Maria Teste", detail: "Clínico Geral • Dra. Danielle Costa", status: "Finalizada", consultationType: "Consulta" }],
  };
  assert.equal(publicReturnIsEligible(returnState, "Maria Teste", "Clínico Geral", "Dra. Danielle Costa", "2026-11-10"), true);
  assert.equal(publicReturnIsEligible(returnState, "Maria Teste", "Clínico Geral", "Dra. Danielle Costa", "2026-11-25"), false);
});

test("return stays available through the thirtieth calendar day after the consultation", () => {
  const state = { appointments: [{
    patient: "Paciente Teste", status: "Finalizada", consultationType: "Consulta",
    date: "2026-11-09", time: "09:00", detail: "Clínico Geral • Dra. Danielle Costa",
  }] };
  const eligible = date => publicReturnIsEligible(state, "Paciente Teste", "Clínico Geral", "Dra. Danielle Costa", date);
  assert.equal(eligible("2026-11-09"), false);
  assert.equal(eligible("2026-11-10"), true);
  assert.equal(eligible("2026-12-09"), true);
  assert.equal(eligible("2026-12-10"), false);
});

test("consultation date selects the historical or configured rate in public and scheduled bookings", () => {
  const pricingRules = [
    { active: true, plan: "Particular", specialty: "Clínico Geral", mode: "fixed", value: 190 },
    { active: true, plan: "Particular", specialty: "Clínico Geral", mode: "fixed", value: 200, startsOn: "2026-11-01" },
    { active: true, plan: "Particular", specialty: "Clínico Geral", mode: "fixed", value: 230, startsOn: "2026-12-01" },
    { active: false, plan: "Particular", specialty: "Clínico Geral", mode: "fixed", value: 990, startsOn: "2026-11-15" },
  ];
  const quote = (date, type = "Consulta") => publicBookingPrice({ pricingRules }, "Clínico Geral", "Particular", type, date).amount;
  assert.equal(quote("2026-10-31"), 190);
  assert.equal(quote("2026-11-01"), 200);
  assert.equal(quote("2026-11-30"), 200);
  assert.equal(quote("2026-12-01"), 230);
  assert.equal(quote("2026-12-01", "Retorno"), 0);
  assert.equal(effectivePricingRule(pricingRules, "Particular", "Clínico Geral", "2026-10-31")?.value, 190);
  assert.equal(quote("2026-12-31"), 230);
  assert.equal(quote("2027-01-01"), 230);
  for (const specialty of ["Geriatria", "Gastroenterologia", "Reumatologia"]) {
    const quotePrivate = (registered, marked) => publicBookingPrice({}, specialty, "Particular", "Consulta", "2027-01-06", "", registered, marked).amount;
    assert.equal(quotePrivate("2026-12-18", "2026-12-31"), 300);
    assert.equal(quotePrivate("2026-12-17", "2027-01-01"), 250);
    assert.equal(quotePrivate("2026-12-18", "2027-01-01"), 300);
  }
  const later = { plan: "Particular", specialty: "Clínica Geral", mode: "fixed", value: 275, startsOn: "2027-05-01", privateAdjustment: true };
  assert.equal(publicBookingPrice({ pricingRules: [later] }, "Clínico Geral", "Particular", "Consulta", "2027-05-01").amount, 275);
  assert.equal(publicBookingPrice({ pricingRules: [later] }, "Clínico Geral", "Convênio", "Consulta", "2027-05-01").amount, 150);
});

test("individual discounts use cents and the original registration date in Brasília", () => {
  assert.equal(patientEligibleForBookingDiscount("2026-12-31T23:59:59-03:00"), true);
  assert.equal(patientEligibleForBookingDiscount("2027-01-01T03:00:00Z"), false);
  assert.equal(patientEligibleForBookingDiscount("2026-02-31"), false);
  assert.equal(patientEligibleForBookingDiscount(undefined), false);
  assert.equal(calculateBookingDiscount(250, { mode: "percent", value: 7.5, reason: "Motivo fictício" }).finalCents, 23125);
  assert.equal(calculateBookingDiscount(250, { mode: "amount", value: 30.25, reason: "Motivo fictício" }).finalCents, 21975);
  assert.equal(calculateBookingDiscount(250, { mode: "amount", value: 251, reason: "Motivo fictício" }), undefined);
  assert.equal(calculateBookingDiscount(250, { mode: "percent", value: 20, reason: " " }), undefined);
});

test("a missed or late-canceled return consumes only the consultations' linked benefit", async () => {
  const { returnCancellationIsLate, returnConsultationKey } = await import("../app/return-benefit.ts");
  const original = { id: 19, date: "2026-11-03", time: "09:00", patient: "Maria Teste", detail: "Clínico Geral • Dra. Danielle Costa", status: "Finalizada", consultationType: "Consulta" };
  const newer = { ...original, id: 23, date: "2026-11-15" };
  const visit = { ...original, id: 21, date: "2026-11-18", consultationType: "Retorno", returnReferenceKey: returnConsultationKey(original) };
  const available = (appointments, date = "2026-11-20") => publicReturnIsEligible({ appointments }, original.patient, "Clínico Geral", "Dra. Danielle Costa", date);
  assert.equal(available([original, { ...visit, status: "Faltou" }]), false);
  assert.equal(available([original, { ...visit, status: "Desmarcada pelo Paciente", returnForfeited: true }]), false);
  assert.equal(available([original, { ...visit, status: "Desmarcada pelo Paciente", returnForfeited: false }]), true);
  assert.equal(available([original, { ...visit, status: "Desmarcada pela Clínica" }]), true);
  assert.equal(available([original, newer, { ...visit, status: "Faltou" }]), true);
  assert.equal(available([original, newer, { ...visit, status: "Faltou", returnReferenceKey: returnConsultationKey(newer) }]), false);
  const timestamp = Date.parse("2026-11-18T12:00:00Z");
  assert.equal(returnCancellationIsLate(visit.date, visit.time, timestamp - 43_200_000, 12), false);
  assert.equal(returnCancellationIsLate(visit.date, visit.time, timestamp - 43_200_000 + 1, 12), true);
  assert.equal(returnCancellationIsLate(visit.date, visit.time, timestamp - 43_200_000, 24), true);
});

test("public modalities use the three supported defaults and respect clinic settings", () => {
  assert.deepEqual(publicBookingCatalog({}).modalities, ["Presencial", "Teleconsulta"]);
  const configItems = { "Modalidades de atendimento": [
    { name: "Presencial", active: false }, { name: "teleconsulta", active: true },
    { name: "Domiciliar", active: true }, { name: "Outra", active: true },
  ] };
  assert.deepEqual(publicBookingCatalog({ configItems }).modalities, ["Teleconsulta"]);
});

test("late return audit identifies the booking and authenticated actor in Brasília time", async () => {
  const { lateReturnAudit } = await import("../app/return-benefit.ts");
  const visit = {
    date: "2026-12-10", time: "09:15:00", patient: "Paciente de teste",
    detail: "Clínico Geral • Dra. Exemplo", status: "Agendada", consultationType: "Retorno",
  };
  const record = lateReturnAudit(visit, "Solicitação da clínica", {
    name: "Recepção", username: "recepcao@exemplo.invalid", role: "Usuário",
  }, new Date("2026-12-02T01:15:00.000Z"));

  assert.equal(record.title, "Retorno fora do prazo confirmado");
  assert.match(record.when, /01\/12\/2026.*22:15:00/);
  assert.equal(record.recordedAt, "2026-12-02T01:15:00.000Z");
  assert.equal(record.user, "Recepção (recepcao@exemplo.invalid) • Usuário");
  assert.match(record.detail, /Retorno em 10\/12\/2026 às 09:15 • Justificativa: Solicitação da clínica/);
});

test("portal hides slots at the 15-minute cutoff and observes the configured booking horizon", async () => {
  const { patientPortalAvailableTimes } = await import("../app/public-booking.ts");
  const { isPortalBookingDateAllowed } = await import("../app/patient-appointment-policy.ts");
  const date = "2026-12-01";
  const now = Date.parse(date + "T13:45:00-03:00");
  const state = {
    professionals: [{ name: "Dra. Teste", specialty: "Clínico Geral", active: true }],
    consultationIntervals: { "Clínico Geral": { startTime: "14:00", endTime: "15:00", intervalMinutes: 30 } },
  };
  assert.deepEqual(patientPortalAvailableTimes(state, "Clínico Geral", "Dra. Teste", date, "Consulta", now), ["14:30"]);
  assert.deepEqual(patientPortalAvailableTimes(state, "Clínico Geral", "Dra. Teste", date, "Consulta", now - 1), ["14:00", "14:30"]);
  assert.equal(publicBookingCatalog(state).maxBookingDays, 30);
  assert.equal(isPortalBookingDateAllowed("2026-12-31", 30, now), true);
  assert.equal(isPortalBookingDateAllowed("2027-01-01", 30, now), false);
  assert.deepEqual(patientPortalAvailableTimes({ ...state, clinicDetails: { portalBookingWindowDays: 0 } }, "Clínico Geral", "Dra. Teste", "2026-12-02", "Consulta", now), []);
});

test("late portal returns require ownership and a doctor's authorization and cannot reuse the benefit", () => {
  const origin = { id: 100, patientId: "a", patient: "Paciente Teste", status: "Finalizada",
    consultationType: "Consulta", date: "2026-11-03", time: "09:00", detail: "Clínico Geral • Dra. Danielle Costa" };
  const auth = { doctor: "Dra. Danielle Costa", when: "2026-12-04T12:00:00Z" };
  const choose = (state, owns, professional = "Dra. Danielle Costa") =>
    publicReturnReference(state, origin.patient, "Clínico Geral", professional, "2026-12-08", owns);
  const config = { appointments: [origin], doctorReturnAuthorizations: { "id:100": auth } };
  assert.equal(choose({ appointments: [origin] }, () => true), undefined);
  assert.equal(choose(config), undefined);
  assert.equal(choose(config, () => false), undefined);
  assert.equal(choose(config, () => true, "Dra. Juliana Coimbra"), undefined);
  assert.equal(choose(config, () => true), origin);
  const used = { ...origin, id: 101, date: "2026-12-07", status: "Agendada",
    consultationType: "Retorno", returnReferenceKey: "id:100" };
  assert.equal(choose({ ...config, appointments: [origin, used] }, () => true), undefined);
});

test("professional pricing applies to the dated portal quote and falls back to the shared rate", () => {
  const professional = "Dra. Danielle Costa";
  const specialty = "Clínico Geral";
  const date = "2026-12-10";
  const specific = { professional, plan: "Particular", specialty, value: 220, mode: "fixed", active: true, startsOn: date };
  const config = { ...state, pricingRules: [...state.pricingRules, specific] };
  assert.equal(publicBookingCatalog(config, date, professional).prices[specialty].Particular, 220);
  assert.equal(publicBookingPrice(config, specialty, "Particular", "Consulta", date, "Dra. Juliana Coimbra").amount, 150);
  assert.equal(publicBookingPrice(config, specialty, "Particular", "Consulta", "2026-12-09", professional).amount, 150);
  assert.equal(publicBookingPrice(config, specialty, "Particular", "Consulta", date, professional).amount, 220);
});

test("only management roles may review and approve exceptional portal returns", async () => {
  const { canApprovePortalReturn, canRequestPortalReturn } = await import("../app/portal-return-approval.ts");
  const { applicationRoles } = await import("../app/user-role.ts");
  assert.deepEqual(applicationRoles.filter(canApprovePortalReturn), ["Master", "Administrador", "Gerente"]);
  assert.deepEqual(applicationRoles.filter(canRequestPortalReturn), ["Usuário"]);
});

test("9.7.25: vigência pela consulta com cadastro em branco na regra", () => {
  for (const specialty of ["Gastroenterologia", "Reumatologia", "Geriatria"]) {
    const base = { plan: "Particular", specialty, mode: "fixed", active: true, bookingAdjustment: true, privateAdjustment: true };
    const pricingRules = [
      { ...base, startsOn: "2026-01-01", value: 200 },
      { ...base, startsOn: "2027-01-01", value: 300, patientRegisteredFrom: undefined },
    ];
    for (const registered of [undefined, "2026-01-01", "2026-12-20"]) {
      const quote = date => publicBookingPrice({ pricingRules }, specialty, "Particular", "Consulta", date, "", registered, "2026-12-24").amount;
      assert.equal(quote("2026-12-31"), 200);
      assert.equal(quote("2027-01-01"), 300);
      assert.equal(quote("2027-01-05"), 300);
      assert.equal(quote("2026-12-31"), 200);
    }
    assert.equal(publicBookingPrice({ pricingRules }, specialty, "Particular", "Retorno", "2027-01-05").amount, 0);
    assert.equal(publicBookingPrice({ pricingRules: [...pricingRules, { plan: "Convênio teste", specialty, mode: "fixed", value: 135 }] }, specialty, "Convênio teste", "Consulta", "2027-01-05").amount, 135);
  }
});

test("public booking allows exactly the two approved active insurance plans, without mutating administrative settings", () => {
  const plans = [
    { name: "DU BENEFÍCIOS ", active: true },
    { name: "Tríade Calistenia", active: false },
    { name: "Projeto Silvinha Dudu", active: true },
    { name: "Saúde não tem Idade", active: true },
    { name: "IPSM", active: true },
    { name: "Consultas Externas", active: true },
    { name: "Tríade", active: true },
    { name: "Ducash", active: true },
  ];
  const original = structuredClone(plans);
  const catalog = publicBookingCatalog({ ...state, configItems: { ...state.configItems, "Convênios": plans } });
  assert.deepEqual(catalog.plans, ["Particular", "DU BENEFÍCIOS", "Tríade"]);
  assert.deepEqual(catalog.insurancePlans.map(portalInsuranceDisplayName), ["Du Benefícios", "Tríade Calistenia"]);
  assert.deepEqual(publicBookingCatalog({ configItems: { "Convênios": plans.filter(item => item.name !== "Tríade") } }).insurancePlans, ["DU BENEFÍCIOS"]);
  assert.deepEqual(Object.keys(catalog.prices["Clínico Geral"]), catalog.plans);
  assert.deepEqual(plans, original);
  assert.deepEqual(publicBookingCatalog({}).plans, ["Particular"]);
});

test("Tríade Calistenia presents the legacy agreement but preserves its exact price key and active status", () => {
  const cfg = [{ name: "Tríade", active: true }, { name: "Du Benefícios", active: true },
    { name: "Projeto Silvinha Dudu", active: true }, { name: "Fácil Consulta", active: true },
    { name: "Tríade outro projeto", active: true }];
  const pricingRules = [
    { plan: "Particular", specialty: "Clínico Geral", mode: "fixed", value: 300, active: true },
    { plan: "Tríade", specialty: "Clínico Geral", mode: "discount", value: 15, active: true },
    { plan: "Tríade Calistenia", specialty: "Clínico Geral", mode: "fixed", value: 190, active: true },
  ];
  const data = { ...state, configItems: { ...state.configItems, "Convênios": cfg }, pricingRules };
  const catalog = publicBookingCatalog(data, "2027-01-05");
  assert.deepEqual(catalog.insurancePlans, ["Du Benefícios", "Tríade"]);
  assert.deepEqual(catalog.insurancePlans.map(portalInsuranceDisplayName), ["Du Benefícios", "Tríade Calistenia"]);
  assert.equal(catalog.prices["Clínico Geral"]["Tríade"], 255);
  assert.equal(catalog.prices["Clínico Geral"]["Tríade Calistenia"], undefined);
  const both = publicBookingCatalog({ ...data, configItems: { "Convênios": [...cfg, { name: "Tríade Calistenia", active: true }] } });
  assert.deepEqual(both.insurancePlans, ["Du Benefícios", "Tríade Calistenia"]);
  assert.equal(both.prices["Clínico Geral"]["Tríade Calistenia"], 190);
  const inactive = publicBookingCatalog({ ...data, configItems: { "Convênios": [{ name: "Tríade", active: false }] } });
  assert.deepEqual(inactive.insurancePlans, []);
  const dashed = publicBookingCatalog({ ...data, configItems: { "Convênios": [{ name: "Tríade – Calistenia", active: true }] } });
  assert.deepEqual(dashed.insurancePlans, ["Tríade – Calistenia"]);
  assert.equal(portalInsuranceDisplayName(dashed.insurancePlans[0]), "Tríade Calistenia");
});

test("the public API and booking persistence accept the active legacy Tríade key", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { GET } = await import("../app/api/public-booking/route.ts");
  const { writePublicBookingAppointment } = await import("../app/auth-server.ts");
  const { pricingDateInSaoPaulo } = await import("../app/consultation-price-validity.ts");
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
  const configured = [{ name: "Tríade", active: true }, { name: "Du Benefícios", active: true }, { name: "Fácil Consulta", active: true }];
  const fixture = { ...state, appointments: [], patients: [], scheduleBlocks: [], configItems: { ...state.configItems, "Convênios": configured },
    pricingRules: [{ plan: "Particular", specialty: "Clínico Geral", mode: "fixed", value: 300, active: true },
      { plan: "Tríade", specialty: "Clínico Geral", mode: "discount", value: 15, active: true }] };
  db.prepare("INSERT INTO clinic_state VALUES ('main', ?, ?, 1)").run(JSON.stringify(fixture), new Date().toISOString());
  const previous = { db: globalThis.__VIVACLIN_SUPABASE_DB__, env: globalThis.__VIVACLIN_ENV__, ready: globalThis.__VIVACLIN_AUTH_READY__ };
  globalThis.__VIVACLIN_ENV__ = undefined;
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_SUPABASE_DB__ = {
    prepare(query) {
      if (/FROM consultas\b/.test(query)) return { all: async () => ({ results: [] }) };
      const statement = db.prepare(query);
      const bind = (...args) => ({ first: async () => statement.get(...args), all: async () => ({ results: statement.all(...args) }) });
      return { ...bind(), bind };
    }
  };
  try {
    const response = await GET(new Request("https://vivaclin.example.test/api/public-booking"));
    assert.equal(response.status, 200);
    const catalog = await response.json();
    assert.deepEqual(catalog.insurancePlans, ["Du Benefícios", "Tríade"]);
    const date = new Date(pricingDateInSaoPaulo() + "T12:00:00Z");
    date.setUTCDate(date.getUTCDate() + 2);
    const input = { name: "Paciente Fictício", phone: "31999999999", email: "teste@example.invalid", cpf: "52998224725",
      modality: "Presencial", specialty: "Clínico Geral", professional: "Dra. Danielle Costa",
      date: date.toISOString().slice(0, 10), time: "08:00", attendanceType: "Convênio", plan: "Tríade",
      consultationType: "Consulta", protocol: "HML-TRIADE" };
    await assert.rejects(writePublicBookingAppointment({ ...input, plan: "Fácil Consulta" }), /INVALID_PUBLIC_BOOKING_PLAN/);
    await assert.rejects(writePublicBookingAppointment({ ...input, plan: "Tríade Calistenia" }), /INVALID_PUBLIC_BOOKING_PLAN/);
    assert.equal((await writePublicBookingAppointment(input)).price.amount, 255);
    const saved = JSON.parse(db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get().payload);
    assert.equal(saved.appointments.length, 1);
    assert.equal(saved.appointments[0].plan, "Tríade");
    assert.equal(saved.appointments[0].price, 255);
    assert.deepEqual(saved.configItems["Convênios"], configured);
    assert.deepEqual(saved.pricingRules, fixture.pricingRules);
  } finally {
    globalThis.__VIVACLIN_SUPABASE_DB__ = previous.db;
    globalThis.__VIVACLIN_ENV__ = previous.env;
    globalThis.__VIVACLIN_AUTH_READY__ = previous.ready;
    db.close();
  }
});
