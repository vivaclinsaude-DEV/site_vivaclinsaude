import assert from "node:assert/strict";
import test from "node:test";
import { patientsDueForRecall } from "../app/patient-recall.ts";

test("recall uses the most recent completed consultation, strict 60-day cutoff and active bookings", () => {
  const patients = ["A", "B", "C", "D", "E"].map(name => ({ id: name, name, phone: "3100000000", cpf: "", email: name + "@example.test" }));
  const visit = (patientId, date, status = "Finalizada") => ({ patientId, patient: patientId, date, status, time: "09:00", detail: "Consulta teste" });
  const visits = [
    visit("A", "2026-09-26"), visit("A", "2026-11-01", "Faltou"), visit("A", "2026-12-01", "Desmarcada pela Clínica"),
    visit("B", "2026-09-27"), visit("C", "2026-08-01"), visit("C", "2026-10-01", "Atendido"),
    visit("D", "2026-08-01"), visit("D", "2026-12-01", "Agendada"),
    visit("E", "2026-08-01"), visit("E", "2026-11-26", "Confirmada"),
  ];
  assert.deepEqual(patientsDueForRecall(patients, visits, "2026-11-26").map(({ patient, days }) =>
    [patient.name, patient.email, days]), [["A", "A@example.test", 61]]);
});

test("a legacy consultation is matched only when the patient name identifies one person", () => {
  const first = { id: "a", name: "João Exemplo", phone: "", cpf: "" };
  const second = { ...first, id: "b" };
  const visit = { patient: "JOAO  EXEMPLO", date: "2026-08-01", status: "Finalizada", time: "09:00", detail: "" };
  assert.equal(patientsDueForRecall([first], [visit], "2026-11-26").length, 1);
  assert.equal(patientsDueForRecall([first, second], [visit], "2026-11-26").length, 0);
});
