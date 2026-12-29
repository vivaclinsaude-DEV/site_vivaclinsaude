import assert from "node:assert/strict";
import test from "node:test";

import {
  createMedicalPrescriptionRecord,
  normalizePrescriptionItem,
  normalizePrescriptionDate,
  prescriptionsForPatient,
  prescriptionItemIsComplete,
} from "../app/medical-prescription.ts";

test("prescription item requires medication, posology and quantity", () => {
  assert.equal(prescriptionItemIsComplete({ medication: "Dipirona", frequency: "A cada 8 horas", quantity: "10 comprimidos" }), true);
  assert.equal(prescriptionItemIsComplete({ medication: "Dipirona", quantity: "10 comprimidos" }), false);
  assert.equal(normalizePrescriptionItem({ medication: "  Dipirona  " }).medication, "Dipirona");
});

test("doctor-selected prescription date is validated independently from audit creation time", () => {
  assert.equal(normalizePrescriptionDate("2026-11-08"), "2026-11-08");
  assert.equal(normalizePrescriptionDate("2026-02-30", new Date("2026-11-09T12:00:00.000Z")), "2026-11-09");
});

test("prescription record preserves consultation, patient and physician identification", () => {
  const record = createMedicalPrescriptionRecord({
    prescriptionCategory: "Comum",
    prescriptionDate: "2026-11-02",
    specialty: "Clínica Médica e Gastroenterologia",
    items: [{ id: "item-1", medication: "Dipirona", presentation: "500 mg", route: "Via oral", frequency: "1 comprimido a cada 8 horas", duration: "3 dias", quantity: "9 comprimidos", instructions: "Após alimentação" }],
    generalInstructions: "Manter hidratação.",
  }, {
    consultationKey: "consultation:123",
    patientName: "Paciente Teste",
    patientCpf: "000.000.000-00",
    patientAddress: "Rua Sete de Setembro, 863 - Bairro Nacional - Contagem/MG",
    consultationDate: "2026-11-04",
    professionalName: "Dra. Danielle Lima da Costa",
    council: "CRM/MG",
    registration: "12345",
    specialty: "Clínica médica",
  }, new Date("2026-11-04T15:00:00.000Z"));

  assert.equal(record.consultationKey, "consultation:123");
  assert.equal(record.patientName, "Paciente Teste");
  assert.equal(record.professionalName, "Dra. Danielle Lima da Costa");
  assert.equal(record.registration, "12345");
  assert.equal(record.specialty, "Clínica Médica e Gastroenterologia");
  assert.equal(record.items.length, 1);
  assert.equal(record.createdAt, "2026-11-04T15:00:00.000Z");
  assert.equal(record.prescriptionDate, "2026-11-02");
});

test("prescription record rejects missing items or physician registration", () => {
  const identity = { consultationKey: "consultation:123", patientName: "Paciente", patientCpf: "", patientAddress: "Rua A, 10", consultationDate: "2026-11-04", professionalName: "Médico", council: "CRM/MG", registration: "12345", specialty: "Clínica médica" };
  assert.throws(() => createMedicalPrescriptionRecord({ prescriptionCategory: "Comum", prescriptionDate: "2026-11-09", specialty: "Clínica médica", items: [], generalInstructions: "" }, identity), /PRESCRIPTION_WITHOUT_ITEMS/);
  assert.throws(() => createMedicalPrescriptionRecord({ prescriptionCategory: "Comum", prescriptionDate: "2026-11-09", specialty: "", items: [{ id: "1", medication: "Dipirona", presentation: "", route: "Via oral", frequency: "8\/8h", duration: "", quantity: "10", instructions: "" }], generalInstructions: "" }, identity), /PRESCRIPTION_WITHOUT_SPECIALTY/);
  assert.throws(() => createMedicalPrescriptionRecord({ prescriptionCategory: "Comum", prescriptionDate: "2026-11-09", specialty: "Clínica médica", items: [{ id: "1", medication: "Dipirona", presentation: "", route: "Via oral", frequency: "8\/8h", duration: "", quantity: "10", instructions: "" }], generalInstructions: "" }, { ...identity, registration: "" }), /PRESCRIPTION_WITHOUT_IDENTITY/);
  assert.throws(() => createMedicalPrescriptionRecord({ prescriptionCategory: "Medicamento controlado", prescriptionDate: "2026-11-09", specialty: "Clínica médica", items: [{ id: "1", medication: "Clonazepam", presentation: "2 mg", route: "Via oral", frequency: "1 vez ao dia", duration: "30 dias", quantity: "30 comprimidos", instructions: "" }], generalInstructions: "" }, { ...identity, patientAddress: "" }), /CONTROLLED_PRESCRIPTION_WITHOUT_PATIENT_ADDRESS/);
});

test("patient prescription history includes different doctors and excludes unrelated patients", () => {
  const base = {
    consultationKey: "consultation:123",
    patientName: "Paciente Teste",
    patientCpf: "000.000.000-00",
    consultationDate: "2026-11-04",
    professionalName: "Dra. Danielle Lima da Costa",
    council: "CRM/MG",
    registration: "12345",
    specialty: "Clínica médica",
    createdAt: "2026-11-04T15:00:00.000Z",
    prescriptionDate: "2026-11-04",
    items: [{ id: "1", medication: "Dipirona", presentation: "", route: "Via oral", frequency: "8/8h", duration: "", quantity: "10", instructions: "" }],
    generalInstructions: "",
  };
  const first = { ...base, id: "rx-1" };
  const second = { ...base, id: "rx-2", consultationKey: "consultation:456", professionalName: "Dr. Outro Médico" };
  const unrelated = { ...base, id: "rx-3", patientName: "Outra Pessoa", patientCpf: "111.111.111-11" };
  const history = prescriptionsForPatient({ a: [first, second], duplicate: [first], other: [unrelated] }, { name: "Paciente Teste", cpf: "000.000.000-00" });

  assert.deepEqual(history.map(record => record.id), ["rx-1", "rx-2"]);
});
