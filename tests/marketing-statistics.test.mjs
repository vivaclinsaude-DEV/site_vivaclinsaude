import test from "node:test";
import assert from "node:assert/strict";
import { buildMarketingStatistics } from "../app/marketing-statistics.ts";

test("configured specialties and acquisition channels remain visible with zero values", () => {
  const statistics = buildMarketingStatistics({
    patients: [],
    appointments: [],
    configItems: {
      "Especialidades": [
        { name: "Clínico Geral — 30 min", active: true },
        { name: "Inativa — 30 min", active: false },
      ],
      "Como conheceu a clínica?": [
        { name: "Google", active: true },
        { name: "Canal inativo", active: false },
      ],
    },
    generatedAt: "2026-10-23T00:00:00.000Z",
  });

  assert.deepEqual(statistics.appointmentSummary, {
    total: 0,
    attended: 0,
    absent: 0,
    canceled: 0,
    open: 0,
    returns: 0,
    consultations: 0,
    particular: 0,
    insurance: 0,
  });
  assert.deepEqual(statistics.specialties, [{
    specialty: "Clínico Geral",
    total: 0,
    attended: 0,
    absent: 0,
    canceled: 0,
    open: 0,
    returns: 0,
    consultations: 0,
    particular: 0,
    insurance: 0,
    attendanceRate: 0,
    absenceRate: 0,
    cancellationRate: 0,
  }]);
  assert.deepEqual(statistics.sources, [
    { label: "Google", count: 0, share: 0 },
    { label: "Não informado", count: 0, share: 0 },
  ]);
  assert.equal(statistics.totalPatients, 0);
  assert.equal(statistics.informedPatients, 0);
  assert.equal(statistics.notInformedPatients, 0);
  assert.deepEqual(statistics.period, { startDate: null, endDate: null });
  assert.equal(statistics.sourceFilter, null);
});

test("marketing statistics can filter patients and appointments by acquisition source", () => {
  const statistics = buildMarketingStatistics({
    patients: [
      { id: 1, name: "Paciente Google", acquisitionSource: "Google" },
      { id: 2, name: "Paciente Indicação", acquisitionSource: "Indicação" },
    ],
    appointments: [
      { patientId: 1, patient: "Paciente Google", date: "2026-11-03", detail: "Clínico Geral", status: "Finalizada", consultationType: "Consulta", plan: "Particular" },
      { patientId: 2, patient: "Paciente Indicação", date: "2026-11-03", detail: "Clínico Geral", status: "Faltou", consultationType: "Consulta", plan: "IPSM" },
    ],
    configItems: {
      "Especialidades": [{ name: "Clínico Geral — 30 min", active: true }],
      "Como conheceu a clínica?": [{ name: "Google", active: true }, { name: "Indicação", active: true }],
    },
    sourceFilter: "google",
  });

  assert.equal(statistics.sourceFilter, "Google");
  assert.equal(statistics.totalPatients, 1);
  assert.deepEqual(statistics.sources, [{ label: "Google", count: 1, share: 100 }]);
  assert.equal(statistics.appointmentSummary.total, 1);
  assert.equal(statistics.appointmentSummary.attended, 1);
  assert.equal(statistics.appointmentSummary.absent, 0);
});

test("selected acquisition source remains visible with zero values", () => {
  const statistics = buildMarketingStatistics({
    patients: [],
    appointments: [],
    configItems: {
      "Especialidades": [{ name: "Geriatria — 30 min", active: true }],
      "Como conheceu a clínica?": [{ name: "Indicação", active: true }],
    },
    sourceFilter: "Indicação",
  });

  assert.equal(statistics.sourceFilter, "Indicação");
  assert.deepEqual(statistics.sources, [{ label: "Indicação", count: 0, share: 0 }]);
  assert.equal(statistics.specialties[0].total, 0);
});

test("records are consolidated into the configured zero-filled rows", () => {
  const statistics = buildMarketingStatistics({
    patients: [{ acquisitionSource: "google" }],
    appointments: [{ detail: "Clínico Geral • Dra. Ana", status: "Finalizada", consultationType: "Retorno", plan: "Particular" }],
    configItems: {
      "Especialidades": [{ name: "Clínico Geral — 30 min", active: true }],
      "Como conheceu a clínica?": [{ name: "Google", active: true }],
    },
  });

  assert.equal(statistics.sources.find(row => row.label === "Google")?.count, 1);
  assert.equal(statistics.specialties[0].specialty, "Clínico Geral");
  assert.equal(statistics.specialties[0].attended, 1);
  assert.equal(statistics.specialties[0].returns, 1);
  assert.equal(statistics.specialties[0].attendanceRate, 100);
});

test("marketing statistics can be extracted by an inclusive date period", () => {
  const statistics = buildMarketingStatistics({
    patients: [
      { name: "Paciente do período", acquisitionSource: "Google" },
      { name: "Paciente de fora", acquisitionSource: "Indicação" },
    ],
    appointments: [
      { patient: "Paciente do período", date: "2026-10-15", detail: "Geriatria", status: "Finalizada", consultationType: "Consulta", plan: "IPSM" },
      { patient: "Paciente de fora", date: "2026-09-30", detail: "Geriatria", status: "Faltou", consultationType: "Consulta", plan: "Particular" },
    ],
    configItems: {
      "Especialidades": [{ name: "Geriatria — 30 min", active: true }],
      "Como conheceu a clínica?": [{ name: "Google", active: true }, { name: "Indicação", active: true }],
    },
    startDate: "2026-10-01",
    endDate: "2026-10-31",
  });

  assert.deepEqual(statistics.period, { startDate: "2026-10-01", endDate: "2026-10-31" });
  assert.equal(statistics.appointmentSummary.total, 1);
  assert.equal(statistics.appointmentSummary.attended, 1);
  assert.equal(statistics.appointmentSummary.absent, 0);
  assert.equal(statistics.totalPatients, 1);
  assert.equal(statistics.sources.find(row => row.label === "Google")?.count, 1);
  assert.equal(statistics.sources.find(row => row.label === "Indicação")?.count, 0);
});
