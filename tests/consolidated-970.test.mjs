import assert from "node:assert/strict";
import { test } from "node:test";
import { aestheticServicePrice, aestheticServices } from "../app/aesthetic-services.ts";
import { externalConsultationDoctor, isExternalBookingProfessional } from "../app/external-consultations.ts";
import { birthdayWeek, marketingBirthdays } from "../app/marketing-birthdays.ts";
import { agendaSlotAvailable, publicReturnReference } from "../app/public-booking.ts";
import { availableCardRates, parseCardRate, receiptAmounts } from "../app/receipts-ledger.ts";
import { datedPrivateConsultationPrice, pricingDateInSaoPaulo, withApprovedPrivateAdjustments } from "../app/consultation-price-validity.ts";
import { canExportMarketingPatients, marketingExportFilters, marketingPatientWorkbook } from "../app/marketing-patient-export.ts";
import { strFromU8, unzipSync } from "fflate";

test("exportação de Marketing filtra consentimento de campanhas e grava texto seguro", () => {
  const filters = marketingExportFilters(new URLSearchParams("region=centro&city=caratinga&min=19&max=19&authorization=all"));
  const patients = [
    { name: "=Nome de teste", birthDate: "2006-12-22", neighborhood: "Centro", city: "Caratinga", phone: "001234567", marketingCampaignContact: true },
    { name: "Sem autorização", birthDate: "2007-01-01", neighborhood: "Centro", city: "Caratinga", phone: "99999999", marketingBirthdayContact: true },
    { name: "Outra cidade", birthDate: "2007-01-01", neighborhood: "Centro", city: "Outra", phone: "99999998", marketingCampaignContact: true },
  ];
  const { bytes, count } = marketingPatientWorkbook(patients, filters, "2026-12-21", "2026-12-21T15:00:00Z");
  assert.equal(count, 2);
  const xml = strFromU8(unzipSync(bytes)["xl/worksheets/sheet1.xml"]);
  assert.match(xml, /t="inlineStr"><is><t xml:space="preserve">001234567/);
  assert.match(xml, /t="inlineStr"><is><t xml:space="preserve">=Nome de teste/);
  assert.doesNotMatch(xml, /99999999|99999998|<f[ >]/);
  assert.equal(canExportMarketingPatients("Marketing"), true);
  assert.equal(canExportMarketingPatients("Profissional"), false);
  assert.equal(marketingExportFilters(new URLSearchParams("min=40&max=20")), undefined);
});

test("a classificação externa exige vínculo à médica habilitada", () => {
  const doctor = { name: "Dra. Juliana Coimbra Mendonça", active: true, isDoctor: true, registration: "CRM-MG 100919" };
  assert.equal(isExternalBookingProfessional([doctor], doctor.name), true);
  assert.equal(isExternalBookingProfessional([doctor], "Outra médica"), false);
  assert.equal(isExternalBookingProfessional([{ ...doctor, registration: "CRM 12345" }], doctor.name), false);
  const registry = [
    { id: 10, name: "Dra. Danielle — cadastro de teste", active: true, isDoctor: true, registration: "CRM/MG 97.775" },
    { id: 11, name: "Dra. Juliana — cadastro de teste", active: true, council: "CRM/MG", registration: "100.919/MG", email: "juliana@example.invalid" },
    { id: 12, name: "Dra. Fictícia", active: true, isDoctor: true, registration: "CRM/MG 88888" },
  ];
  assert.deepEqual(registry.map(record => isExternalBookingProfessional(registry, record.name, record.id)), [true, true, false]);
  assert.equal(isExternalBookingProfessional(registry, registry[0].name, 11), false);
  assert.equal(externalConsultationDoctor(registry, registry[1])?.id, "juliana");
});

test("vigência, serviço específico e profissional determinam o preço comercial de estética", () => {
  const service = { id: "limpeza", name: "Limpeza fictícia", minutes: 60, price: 160, professionalIds: [42] };
  const fixed = { mode: "fixed", active: true, plan: "Particular", specialty: "Esteticista" };
  const rules = [
    { ...fixed, value: 155, professional: "Profissional fictícia", startsOn: "2027-01-01" },
    { ...fixed, value: 200, service: "limpeza", professional: "Profissional fictícia", startsOn: "2026-12-01" },
    { ...fixed, value: 330, service: "outro", professional: "Profissional fictícia", startsOn: "2026-12-01" },
    { ...fixed, mode: "discount", value: 25, plan: "Convênio fictício", service: "limpeza", startsOn: "2027-01-01" },
  ];
  assert.equal(aestheticServicePrice(service, rules, "Particular", "2026-11-30", "Profissional fictícia"), 160);
  assert.equal(aestheticServicePrice(service, rules, "Particular", "2027-02-01", "Profissional fictícia"), 200);
  assert.equal(aestheticServicePrice(service, rules, "Convênio fictício", "2027-02-01", "Profissional fictícia"), 150);
});

test("taxa padrão cobre parcelas livres sem superar o limite ou uma regra específica", () => {
  const base = parseCardRate({ acquirer: "Adquirente fictícia", method: "Cartão de crédito", installments: 1, maxInstallments: 4, feeBps: 300, surchargeBps: 300 });
  assert.ok(base);
  const rates = availableCardRates([base, { ...base, installments: 2, active: false, maxInstallments: undefined },
    { ...base, installments: 3, feeBps: 450, maxInstallments: undefined }, { ...base, installments: 5 }]);
  assert.deepEqual(rates.map(item => item.rate.installments).sort(), [1, 3, 4]);
  const three = rates.find(item => item.rate.installments === 3).rate;
  assert.equal(receiptAmounts(10_000, three).feeCents, 450);
  assert.equal(receiptAmounts(10_000, three).surchargeCents, 0);
});

test("aniversariantes só projetam pacientes autorizados e deduplicam a felicitação no ano", () => {
  const date = "2027-01-01";
  const week = birthdayWeek(date);
  assert.deepEqual(week, { start: "2026-12-28", end: "2027-01-03" });
  const optedIn = { id: "one", name: "Pessoa fictícia", birthDate: "2001-01-01", phone: "555", marketingBirthdayContact: true, clinical: "privado" };
  assert.deepEqual(marketingBirthdays([optedIn, { ...optedIn, id: "two", marketingBirthdayContact: false }], week.start, week.end,
    new Set([JSON.stringify(["one", date])])), [{ id: "one", name: "Pessoa fictícia", date, contact: "555", sent: true }]);
});

test("serviço de estética respeita vínculo e duração sem liberar retorno", () => {
  const items = [{ name: "Serviço fictício", active: true, aestheticService: { minutes: 90, price: 100, professionalIds: [42] } }];
  assert.equal(aestheticServices(items, 42)[0].minutes, 90);
  assert.deepEqual(aestheticServices(items, 43), []);
  const visit = { detail: "Esteticista • Profissional fictícia", patient: "Pessoa fictícia", date: "2027-01-02", time: "08:00", status: "Agendada", aestheticDuration: 90 };
  const state = { appointments: [visit] };
  assert.equal(agendaSlotAvailable(state, { ...visit, time: "09:00" }), false);
  assert.equal(agendaSlotAvailable({}, { ...visit, consultationType: "Retorno" }), false);
  assert.equal(publicReturnReference({ appointments: [{ ...visit, status: "Finalizada" }] }, visit.patient, "Esteticista", "Profissional fictícia", "2027-01-03"), undefined);
});

test("reajuste particular usa os cortes de consulta e cadastro no horário de Brasília", () => {
  const cases = [
    ["2026-12-10", "2026-12-29", "2027-01-05", 250],
    ["2026-12-18", "2026-12-29", "2027-01-05", 300],
    ["2026-12-17", "2027-01-04", "2027-01-06", 250],
    ["2026-12-18", "2027-01-04", "2027-01-06", 300],
    ["2027-01-04", "2027-01-04", "2027-01-06", 300],
    ["2026-12-18T02:59:59Z", "2027-01-01", "2027-01-06", 250],
    ["2026-12-18T03:00:00Z", "2027-01-01", "2027-01-06", 300],
    [undefined, "2027-01-01", "2027-01-06", 250],
  ];
  for (const specialty of ["Gastroenterologia", "Reumatologia", "Geriatria"]) {
    for (const [registered, marked, attendance, expected] of cases) {
      assert.equal(datedPrivateConsultationPrice([], specialty, "Particular", "Consulta", attendance, "", registered, marked), expected);
    }
  }
  assert.equal(pricingDateInSaoPaulo(new Date("2027-01-01T02:59:59Z")), "2026-12-31");
  assert.equal(pricingDateInSaoPaulo(new Date("2027-01-01T03:00:00Z")), "2027-01-01");
});

test("Configurações administra as faixas sem reintroduzir a regra anterior de Clínica Geral", () => {
  const old = { id: "particular-2027-1", plan: "Particular", specialty: "Clínico Geral", mode: "fixed", startsOn: "2027-01-01", value: 250 };
  const rules = withApprovedPrivateAdjustments([old]);
  assert.equal(rules.some(rule => rule.specialty === "Clínico Geral"), false);
  assert.equal(datedPrivateConsultationPrice([old], "Clínica Geral", "Particular", "Consulta", "2027-01-05"), 180);
  const edited = rules.map(rule => rule.specialty === "Geriatria" && rule.patientRegisteredFrom
    ? { ...rule, patientRegisteredFrom: "2026-12-20", value: 320 }
    : rule);
  const quote = created => datedPrivateConsultationPrice(edited, "Geriatria", "Particular", "Consulta", "2027-01-06", "", created, "2027-01-04");
  assert.equal(quote("2026-12-18"), 250);
  assert.equal(quote("2026-12-20"), 320);
  assert.equal(withApprovedPrivateAdjustments(edited).length, rules.length);
});
