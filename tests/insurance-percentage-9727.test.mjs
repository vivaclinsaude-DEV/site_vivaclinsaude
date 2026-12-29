import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { consultationPriceQuote, priceAfterPercentageDiscount, sameAppointmentPriceBasis } from "../app/consultation-price-validity.ts";
import { publicBookingPrice, publicBookingCatalog } from "../app/public-booking.ts";
import { aestheticServicePrice } from "../app/aesthetic-services.ts";
import { writeClinicState } from "../app/auth-server.ts";

const plan = "Du Benefícios";
const specialty = "Reumatologia";
const medical = ["Gastroenterologia", "Reumatologia", "Geriatria"];
const rate = (specialty, value, startsOn, extra = {}) => ({
  id: `${specialty}-${startsOn}-${value}`, plan: "Particular", specialty, mode: "fixed", value,
  startsOn, active: true, bookingAdjustment: medical.includes(specialty), privateAdjustment: true,
  pricingCatalogInitialized: true, ...extra,
});
const discount = (specialty, value = 25, extra = {}) => ({
  id: `desconto-${specialty}-${value}`, plan, specialty, mode: "discount", value, active: true, ...extra,
});
const medicalRules = medical.flatMap(s => [rate(s, 200, "2026-01-01"), rate(s, 300, "2027-01-01")]);
const baseRules = [...medicalRules, discount("Especialidades médicas")];
const quote = (rules, s, date, professional = "", registered = undefined, selectedPlan = plan) =>
  consultationPriceQuote(rules, s, selectedPlan, "Consulta", date, professional, registered);
const publicQuote = (rules, s, date, professional = "", registered = undefined, selectedPlan = plan, marked = "2026-12-25") =>
  publicBookingPrice({ pricingRules: rules }, s, selectedPlan, "Consulta", date, professional, registered, marked).amount;

test("25% follows appointment date, not booking date, across all three specialties", () => {
  for (const s of medical) {
    const before = quote(baseRules, s, "2026-12-31");
    const after = quote(baseRules, s, "2027-01-01");
    assert.deepEqual([before.base, before.amount, after.base, after.amount], [200, 150, 300, 225]);
    assert.equal(publicQuote(baseRules, s, "2027-01-05"), 225);
    assert.equal(publicQuote(baseRules, s, "2026-12-31", "", undefined, plan, "2027-01-05"), 150);
  }
});

test("professional-specific and eligible patient registration bands select the applicable private table", () => {
  const rules = [...baseRules,
    rate(specialty, 320, "2027-01-01", { professional: "Dra. Exemplo" }),
    rate(specialty, 350, "2027-01-01", { professional: "Dra. Exemplo", patientRegisteredFrom: "2026-12-18" }),
    rate(specialty, 900, "2027-01-01", { active: false, professional: "Dra. Fictícia" }),
  ];
  for (const [doctor, registered, expected] of [
    ["", undefined, 225], ["Dra. Exemplo", "2026-12-17", 240], ["Dra. Exemplo", "2026-12-18", 262.5],
    ["Dra. Fictícia", undefined, 225],
  ]) {
    assert.equal(quote(rules, specialty, "2027-01-05", doctor, registered).amount, expected);
    assert.equal(publicQuote(rules, specialty, "2027-01-05", doctor, registered), expected);
  }
});

test("the discount itself may have a different effective date and specialty priority", () => {
  const rules = [...baseRules, discount(specialty, 10, { startsOn: "2027-01-01" }),
    discount(specialty, 80, { startsOn: "2027-02-01", active: false })];
  assert.equal(quote(rules, specialty, "2026-12-31").amount, 150);
  assert.equal(quote(rules, specialty, "2027-01-01").amount, 270);
  assert.equal(quote(rules, specialty, "2027-02-01").amount, 270);
  assert.equal(publicQuote(rules, "Geriatria", "2027-01-01"), 225);
});

test("fixed plans and free returns are not multiplied by the private adjustment", () => {
  const fixed = { plan: "IPSM", specialty, mode: "fixed", value: 135, active: true };
  const rules = [...baseRules, fixed];
  for (const date of ["2026-12-31", "2027-01-01"]) {
    assert.equal(quote(rules, specialty, date, "", undefined, "IPSM").amount, 135);
    const p = publicBookingPrice({ pricingRules: rules }, specialty, "IPSM", "Consulta", date);
    assert.equal(p.amount, 135);
    assert.equal(p.patientVisible, false);
    assert.equal(publicBookingPrice({ pricingRules: rules }, specialty, plan, "Retorno", date).amount, 0);
  }
});

test("clinical, psychology and nutrition each use their own dated table and applicable specificity", () => {
  const rules = [...baseRules,
    rate("Clínico Geral", 180, "2026-01-01"), rate("Clínico Geral", 220, "2027-01-01"),
    rate("Psicologia", 100, "2026-01-01"), rate("Psicologia", 120, "2027-01-01"),
    rate("Nutrição", 120, "2026-01-01"), rate("Nutrição", 160, "2027-01-01"),
    discount("Psicologia", 10), discount("Nutrição", 20),
  ];
  for (const [s, old, current] of [["Clínico Geral", 135, 165], ["Psicologia", 90, 108], ["Nutrição", 96, 128]]) {
    assert.equal(publicQuote(rules, s, "2026-12-31"), old);
    assert.equal(quote(rules, s, "2027-01-01").amount, current);
    assert.equal(publicQuote(rules, s, "2027-01-01"), current);
  }
  assert.notEqual(quote(rules.filter(r => r !== rules.at(-1)), "Nutrição", "2027-01-01").kind, "discount");
});

test("aesthetic service and distinct professional prices are dated independently", () => {
  const service = { id: "limpeza", name: "Limpeza fictícia", minutes: 60, price: 150 };
  const other = { id: "outro", name: "Outro serviço", minutes: 30, price: 100 };
  const rules = [
    rate("Esteticista", 200, "2026-01-01", { service: service.id }),
    rate("Esteticista", 300, "2027-01-01", { service: service.id }),
    rate("Esteticista", 340, "2027-01-01", { service: service.id, professional: "Profissional fictício" }),
    discount("Esteticista", 25, { service: service.id }),
    discount("Esteticista", 10, { service: other.id }),
    { ...discount("Esteticista", 77), plan: "Convênio fixo", mode: "fixed", service: service.id },
  ];
  assert.equal(aestheticServicePrice(service, rules, plan, "2026-12-31", ""), 150);
  assert.equal(aestheticServicePrice(service, rules, plan, "2027-01-01", ""), 225);
  assert.equal(aestheticServicePrice(service, rules, plan, "2027-01-01", "Profissional fictício"), 255);
  assert.equal(aestheticServicePrice(other, rules, plan, "2027-01-01", ""), 90);
  assert.equal(aestheticServicePrice(service, rules, "Convênio fixo", "2027-01-01", ""), 77);
});

test("round final amount in cents and public catalog returns date-specific estimates", () => {
  assert.equal(priceAfterPercentageDiscount(199.99, 12.5), 174.99);
  assert.equal(priceAfterPercentageDiscount(100.05, 50), 50.03);
  assert.equal(priceAfterPercentageDiscount(300, 100), 0);
  const state = {
    pricingRules: baseRules, professionals: [{ name: "Profissional fictício", specialty, active: true }],
    configItems: { "Convênios": [{ name: plan, active: true }] },
  };
  assert.equal(publicBookingCatalog(state, "2026-12-31").prices[specialty][plan], 150);
  assert.equal(publicBookingCatalog(state, "2027-01-01").prices[specialty][plan], 225);
});

test("unchanged booked price remains distinct from an explicit change in price criteria", () => {
  const a = { plan, date: "2026-12-31", detail: specialty + " • Médica fictícia", patient: "Paciente fictício", patientId: "1", consultationType: "Consulta", price: 150 };
  assert.equal(sameAppointmentPriceBasis(a, { ...a, status: "Finalizada", price: 225 }), true);
  assert.equal(sameAppointmentPriceBasis(a, { ...a, date: "2027-01-01" }), false);
  assert.equal(sameAppointmentPriceBasis(a, { ...a, plan: "Particular" }), false);
  assert.equal(sameAppointmentPriceBasis(a, { ...a, detail: specialty + " • Outra profissional" }), false);
});

test("server rejects stale percentage quotes and persists the new price without repricing a recorded appointment", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
  const professional = { id: 42, name: "Dra. Exemplo", email: "medica@example.test", active: true, specialty };
  const appointment = (date, price, patient, time = "09:00") => ({
    plan, date, time, patient, detail: specialty + " • " + professional.name, status: "Agendada",
    consultationType: "Consulta", modality: "Presencial", attendanceType: "Convênio", price, paid: false,
  });
  const old = appointment("2026-12-31", 150, "Paciente fictício anterior");
  const existingFuture = appointment("2027-01-04", 150, "Paciente fictício já agendado");
  const clinic = { appointments: [old, existingFuture], professionals: [professional], pricingRules: baseRules,
    configItems: { "Convênios": [{ name: plan, active: true }] } };
  db.prepare("INSERT INTO clinic_state VALUES ('main', ?, ?, 1)").run(JSON.stringify(clinic), new Date().toISOString());
  const previous = { db: globalThis.__VIVACLIN_SUPABASE_DB__, env: globalThis.__VIVACLIN_ENV__, ready: globalThis.__VIVACLIN_AUTH_READY__ };
  globalThis.__VIVACLIN_ENV__ = undefined;
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_SUPABASE_DB__ = {
    prepare(query) {
      if (query.includes("FROM auth_sessions")) {
        return { bind: () => ({ first: async () => ({ id: 1, username: "gestao@example.test", display_name: "Gestão fictícia", role: "Master", must_change_password: 0 }) }) };
      }
      if (/FROM (pacientes|consultas|profissionais|auth_users)\b/.test(query)) return { all: async () => ({ results: [] }) };
      const statement = db.prepare(query);
      const bind = (...args) => ({ first: async () => statement.get(...args), all: async () => ({ results: statement.all(...args) }) });
      return { ...bind(), bind };
    },
  };
  const request = new Request("https://vivaclin.example.test/api/clinic-state", { headers: { Cookie: "vivaclin_session=session" } });
  try {
    const wrong = appointment("2027-01-05", 150, "Paciente fictício novo");
    await assert.rejects(writeClinicState(request, { appointments: [old, existingFuture, wrong] }), /BOOKING_PRICE_CHANGED/);
    const correct = { ...wrong, price: 225 };
    assert.equal(await writeClinicState(request, { appointments: [old, { ...existingFuture, status: "Aguardando Chegar" }, correct] }), true);
    const snapshot = JSON.parse(db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get().payload);
    assert.equal(snapshot.appointments.find(r => r.patient === old.patient).price, 150);
    assert.equal(snapshot.appointments.find(r => r.patient === correct.patient).price, 225);
    assert.equal(snapshot.appointments.find(r => r.patient === existingFuture.patient).price, 150);
  } finally {
    globalThis.__VIVACLIN_SUPABASE_DB__ = previous.db;
    globalThis.__VIVACLIN_ENV__ = previous.env;
    globalThis.__VIVACLIN_AUTH_READY__ = previous.ready;
    db.close();
  }
});
