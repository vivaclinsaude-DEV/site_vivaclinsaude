import { normalizeClinicDetails } from "../app/clinic-details.ts";
import assert from "node:assert/strict";
import test from "node:test";

import {
  filterMedicalProduction,
  medicalProductionCsv,
  medicalProductionDateRange,
  medicalProductionRegistry,
  summarizeMedicalProduction,
} from "../app/medical-production-report.ts";

const rows = [
  { date: "2026-01-10", time: "09:00", patient: "Ana", patientCpf: "111", professional: "Dra. Danielle", specialty: "Gastroenterologia", plan: "Particular", consultationType: "Consulta", modality: "Presencial", price: 180, paid: true, paymentMethod: "Pix" },
  { date: "2026-01-12", time: "10:00", patient: "Bruno", patientCpf: "222", professional: "Dra. Juliana", specialty: "Reumatologia", plan: "IPSM", consultationType: "Consulta", modality: "Presencial", price: 150, paid: false },
  { date: "2026-02-01", time: "11:00", patient: "Carla", professional: "Dra. Danielle", specialty: "Clínico Geral", plan: "Particular", consultationType: "Retorno", modality: "Presencial", price: 0, paid: true },
];

const baseFilters = { mode: "Mês", day: "2026-01-10", month: "2026-01", year: "2026", startDate: "2026-01-01", endDate: "2026-01-31", professional: "", plan: "" };

test("medical production resolves day month year and custom ranges", () => {
  assert.deepEqual(medicalProductionDateRange({ ...baseFilters, mode: "Dia" }), { startDate: "2026-01-10", endDate: "2026-01-10" });
  assert.deepEqual(medicalProductionDateRange(baseFilters), { startDate: "2026-01-01", endDate: "2026-01-31" });
  assert.deepEqual(medicalProductionDateRange({ ...baseFilters, mode: "Ano" }), { startDate: "2026-01-01", endDate: "2026-12-31" });
  assert.deepEqual(medicalProductionDateRange({ ...baseFilters, mode: "Período", startDate: "2026-01-11", endDate: "2026-02-01" }), { startDate: "2026-01-11", endDate: "2026-02-01" });
});

test("medical production combines period professional and plan filters", () => {
  assert.deepEqual(filterMedicalProduction(rows, baseFilters).map(row => row.patient), ["Ana", "Bruno"]);
  assert.deepEqual(filterMedicalProduction(rows, { ...baseFilters, professional: "Dra. Danielle" }).map(row => row.patient), ["Ana"]);
  assert.deepEqual(filterMedicalProduction(rows, { ...baseFilters, plan: "IPSM" }).map(row => row.patient), ["Bruno"]);
});

test("medical production totals received and pending amounts", () => {
  assert.deepEqual(summarizeMedicalProduction(rows), { consultations: 3, gross: 330, received: 180, pending: 150 });
  assert.deepEqual(summarizeMedicalProduction([]), { consultations: 0, gross: 0, received: 0, pending: 0 });
});

test("medical production CSV contains the financial columns and patient data", () => {
  const csv = medicalProductionCsv(rows.slice(0, 1));
  assert.match(csv, /Médico/);
  assert.match(csv, /Situação financeira/);
  assert.match(csv, /Dra\. Danielle/);
  assert.match(csv, /180,00/);
});

test("print groups professionals and totals recorded transfers separately from production prices", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { MedicalProductionPrint } = await import("../app/MedicalProductionPrint.tsx");
  const appointment = {
    date: "2026-11-17", time: "09:00", patient: "Paciente Teste", patientRecord: "42",
    professional: "Pessoa A", specialty: "Clínica Geral", plan: "Particular",
    consultationType: "Consulta", modality: "Presencial", price: 200, paid: true,
    transferAmount: 15.25,
  };
  const html = renderToStaticMarkup(createElement(MedicalProductionPrint, {
    clinic: normalizeClinicDetails({ legalName: "Clínica Exemplo LTDA", cnpj: "12345678000195" }),
    rows: [
      appointment,
      { ...appointment, time: "10:00", transferAmount: 14.75 },
      { ...appointment, professional: "Pessoa B", patientRecord: undefined, transferAmount: 0 },
    ],
    professionals: new Map([["Pessoa A", { name: "Pessoa A", council: "CRM/MG", registration: "1234", cpf: "12345678900" }]]),
    period: { startDate: "2026-11-17", endDate: "2026-11-17" },
    issuedOn: "17/11/2026",
    money: value => value.toFixed(2),
  }));
  assert.equal((html.match(/class="medical-production-print-group"/g) || []).length, 2);
  assert.match(html, /Período: 17\/11\/2026 a 17\/11\/2026/);
  assert.match(html, /MÉDICO: PESSOA A/);
  assert.match(html, /CPF: 123\.456\.789-00/);
  assert.match(html, /<th>Valor de Repasse<\/th>/);
  assert.match(html, /class="prescription-clinic-mark" aria-label="Vivaclin Saúde"><svg/);
  assert.match(html, /CRM\/MG: 1234/);
  assert.match(html, /TOTAL PACIENTES <i aria-hidden="true"><\/i> <strong>1<\/strong>/);
  assert.match(html, /VALOR TOTAL <i aria-hidden="true"><\/i> <strong>30\.00<\/strong>/);
  assert.match(html, /<td>—<\/td>/);
  assert.match(html, /Emitido em Contagem, 17\/11\/2026/);
  assert.match(html, /MÉDICO CARIMBO\/ASSINATURA/);
  assert.match(html, /Clínica Exemplo LTDA/);
  assert.match(html, /CNPJ: 12\.345\.678\/0001-95/);
  assert.match(html, /Telefone: \(31\) 92009-0831/);
  assert.doesNotMatch(html, /200\.00/);
});

test("medical production links legacy names to registered doctors and excludes unknown names", () => {
  const registry = medicalProductionRegistry([
    { id: 10, name: "Dra. Danielle Lima da Costa", isDoctor: true, active: true },
    { id: 11, name: "Dra. Danielle Costa", isDoctor: true, active: true },
    { id: 12, name: "Dra. Juliana Coimbra de Mendonça", isDoctor: true, active: true },
    { id: 13, name: "Dra. Juliana Coimbra Mendonça", isDoctor: true, active: true },
    { id: 14, name: "Uma nutricionista", isDoctor: false, active: true },
  ]);
  assert.deepEqual(registry.professionals.map(item => item.name),
    ["Dra. Danielle Lima da Costa", "Dra. Juliana Coimbra de Mendonça"]);
  assert.equal(registry.resolve({ name: "Dra. Danielle Costa", id: 11 }), "Dra. Danielle Lima da Costa");
  assert.equal(registry.resolve({ name: "Dra. Juliana Coimbra Mendonça", id: 10, corrected: true }), "Dra. Juliana Coimbra de Mendonça");
  assert.equal(registry.resolve({ name: "Profissional não informado", id: 12 }), "Dra. Juliana Coimbra de Mendonça");
  assert.equal(registry.resolve({ name: "Um cadastro histórico desconhecido", id: 12 }), undefined);
  assert.equal(registry.resolve({ name: "Uma nutricionista" }), undefined);
});
