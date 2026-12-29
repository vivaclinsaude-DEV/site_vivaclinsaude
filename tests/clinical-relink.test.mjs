import assert from "node:assert/strict";
import test from "node:test";
import { clinicalRelinkVersion, findClinicalReferences, linkClinicalSource, listClinicalRelink, readFullClinicalSource } from "../app/clinical-relink.ts";

test("legacy notes can be linked by patient with their originals and audit preserved", () => {
  const owner = { id: "owner", name: "Paciente de Teste" };
  const other = { id: "other", name: "Outra Pessoa" };
  const key = "2026-10-16-14:30-PACIENTE DE TESTE-Dra. N. Médica";
  const destination = { id: 10, patientId: owner.id, patient: owner.name, date: "2026-10-16", time: "15:00", detail: "Geriatria • Dra. N. Médica" };
  const unrelated = { ...destination, id: 11, patientId: other.id, patient: other.name };
  const backup = { savedMedicalNotes: { [key]: "Texto original" } };
  const current = { ...backup };
  const list = listClinicalRelink(current, backup, [destination, unrelated], owner, [owner, other]);
  assert.equal(list.clinicalEntries[0].date, "2026-10-16");
  assert.deepEqual(list.consultations.map(item => item.key), ["consulta-id::10"]);
  assert.equal(listClinicalRelink(current, backup, [destination], owner, [owner, { ...owner, id: "duplicate" }]).clinicalEntries.length, 0);
  const applied = linkClinicalSource(current, backup, key, destination, "Master", "2026-11-24T12:00:00Z");
  assert.equal(applied.savedMedicalNotes[key], "Texto original");
  assert.match(applied.savedMedicalNotes["consulta-id::10"], /Texto original/);
  assert.equal(applied.administrativeAudits["Importação de backups"].length, 1);
  assert.equal(listClinicalRelink(applied, backup, [destination], owner, [owner]).clinicalEntries.length, 0);
  assert.throws(() => linkClinicalSource({ savedMedicalNotes: { "consulta-id::10": "Outra evolução" } }, backup, key, destination, "Master", ""), /CLINICAL_RELINK_NOTE_CONFLICT/);
});

test("spreadsheet references are resolved for duplicate registrations with the same CPF", () => {
  const patient = { id: "a", name: "Paciente Exemplo", cpf: "032.908.236-19" };
  const duplicate = { ...patient, id: "b", name: "PACIENTE EXEMPLO", cpf: "03290823619" };
  const key = "2026-10-20-13:00 – Paciente Exemplo – Dra. Médica Teste";
  const source = { savedMedicalNotes: { [key]: "Evolução fictícia." } };
  const appointment = { id: 8, patientId: "b", patient: duplicate.name, date: "2026-10-20", time: "15:00", detail: "Geriatria • Dra. Médica Teste" };
  const result = listClinicalRelink({}, source, [appointment], patient, [patient, duplicate]);
  assert.equal(result.clinicalEntries[0].date, "2026-10-20");
  assert.equal(result.consultations[0].key, "consulta-id::8");
  const homonym = { ...duplicate, cpf: "12345678901" };
  const blocked = listClinicalRelink({}, source, [appointment], patient, [patient, homonym]);
  assert.equal(blocked.clinicalEntries.length, 0);
  assert.equal(blocked.diagnostics.ambiguous, 1);
  assert.equal(blocked.diagnostics.referencesFound, 1);
  const original = { ...appointment, patientId: "a", time: "13:00" };
  const identified = listClinicalRelink({}, source, [original], patient, [patient, homonym]);
  assert.equal(identified.clinicalEntries.length, 1);
});


test("detailed viewing and linking preserve the complete clinical text beyond the excerpt", () => {
  const key = "2026-10-16-14:30-Paciente Teste-Dra. Médica Teste";
  const long = "Texto clínico de teste.\n".repeat(90) + "Última linha.";
  const complement = "Evolução complementar de teste.";
  const source = { savedMedicalNotes: { [key]: long }, medicalEvolutions: { [key]: [{ text: complement }] } };
  const appointment = { id: 8, patient: "Paciente Teste", date: "2026-10-16", time: "15:00", detail: "Geriatria • Dra. Médica Teste" };
  assert.deepEqual(readFullClinicalSource(source, key), [long, complement]);
  const updated = linkClinicalSource({}, source, key, appointment, "Master", "");
  assert.deepEqual(readFullClinicalSource(updated, "consulta-id::8"), [long, complement]);
});


test("spacing differences do not hide a legacy note that the current record cannot read", () => {
  const patient = { id: "p", name: "Paciente Exemplo" };
  const key = "2026-09-28-14:30-PACIENTE   EXEMPLO-Dra. Médica Teste";
  const snapshot = { savedMedicalNotes: { [key]: "Última linha disponível." } };
  const appointment = { id: 20, patientId: "p", patient: "Paciente Exemplo", date: "2026-09-28", time: "14:30", detail: "Geriatria • Dra. Médica Teste" };
  const list = listClinicalRelink(snapshot, snapshot, [appointment], patient, [patient]);
  assert.equal(list.clinicalEntries[0].key, key);
  const state = linkClinicalSource(snapshot, snapshot, key, appointment, "Master", "");
  assert.deepEqual(readFullClinicalSource(state, "consulta-id::20"), ["Última linha disponível."]);
  const exact = { ...appointment, patient: "PACIENTE   EXEMPLO" };
  assert.equal(listClinicalRelink(snapshot, snapshot, [exact], patient, [patient]).diagnostics.alreadyLinked, 1);
});

test("reference search can find a spreadsheet row before a patient is selected", () => {
  const key = "2026-09-15-16:00-PACIENTE   EXEMPLO-Dra. Médica Teste";
  const result = findClinicalReferences({ savedMedicalNotes: { [key]: "Conteúdo confidencial" } }, "paciente");
  assert.deepEqual(result, { references: [{ reference: key, date: "2026-09-15", time: "16:00" }], count: 1 });
  assert.equal(findClinicalReferences({ savedMedicalNotes: { [key]: "Conteúdo confidencial" } }, "outro").count, 0);
});

test("a legacy patient without ID can link only to an unambiguous appointment without a conflicting ID", () => {
  const patient = { name: "Pessoa de Teste" };
  const key = "2026-08-26-09:00-PESSOA DE TESTE-Dra. Exemplo";
  const current = { savedMedicalNotes: { [key]: "Evolução de teste" } };
  const appointment = { date: "2026-08-26", time: "10:00", patient: patient.name, detail: "Geriatria • Dra. Exemplo" };
  const result = listClinicalRelink(current, current, [appointment, { ...appointment, time: "11:00", patientId: "someone-else" }], patient, [patient]);
  assert.equal(result.clinicalEntries.length, 1);
  assert.equal(result.consultations.length, 1);
  assert.equal(result.consultations[0].time, "10:00");
});

test("relink confirmation survives unrelated writes and detects changes to the selected records", async () => {
  const patient = { id: "p1", name: "Paciente Exemplo" };
  const key = "2026-08-11-15:00-PACIENTE   EXEMPLO-Dra. Exemplo";
  const prefix = "Evolução de teste. ".repeat(50);
  const initial = { savedMedicalNotes: { [key]: prefix + "final original" } };
  const visit = { id: 20, patientId: patient.id, patient: patient.name, date: "2026-08-11", time: "15:00", detail: "Reumatologia • Dra. Exemplo", status: "Agendada" };
  const version = (state, appointments = [visit]) =>
    clinicalRelinkVersion(patient.id, state, listClinicalRelink(state, state, appointments, patient, [patient]));
  const original = await version(initial);
  const unrelatedWrite = { savedMedicalNotes: { ...initial.savedMedicalNotes, "consulta-id::21": "Outra evolução" } };
  const unrelatedVisit = { ...visit, id: 21, patientId: "p2", patient: "Outra Pessoa" };
  assert.equal(await version(unrelatedWrite, [unrelatedVisit, visit]), original);
  assert.notEqual(await version({ savedMedicalNotes: { [key]: prefix + "final alterado" } }), original);
  assert.notEqual(await version(initial, [{ ...visit, time: "15:30" }]), original);
  const applied = linkClinicalSource(unrelatedWrite, unrelatedWrite, key, visit, "Master", "");
  assert.deepEqual(readFullClinicalSource(applied, "consulta-id::20"), [initial.savedMedicalNotes[key]]);
  assert.equal(applied.savedMedicalNotes["consulta-id::21"], "Outra evolução");
  assert.notEqual(await version(applied), original);
});
