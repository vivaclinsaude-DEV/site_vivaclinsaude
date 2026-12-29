import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { assignPatientRegistrationNumbers } from "../app/patient-registration.ts";

function database() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL)");
  return {
    prepare(query) {
      const statement = sqlite.prepare(query);
      return { first: async () => statement.get(), bind: (...args) => ({ first: async () => statement.get(...args) }) };
    },
  };
}

test("numbers existing patients and preserves numbers after reload and edit", async () => {
  const db = database();
  const legacy = { name: "Pessoa A" };
  const other = { name: "Pessoa B", id: "b" };
  const original = await assignPatientRegistrationNumbers(db, [legacy, other]);
  assert.deepEqual(original.map(patient => patient.registrationNumber), [1, 2]);
  const edited = { name: "Pessoa Editada", id: "a", registrationNumber: 999 };
  const [saved] = await assignPatientRegistrationNumbers(db, [edited], legacy);
  assert.equal(saved.registrationNumber, 1);
  const reloaded = await assignPatientRegistrationNumbers(db, [other, edited]);
  assert.deepEqual(reloaded.map(patient => patient.registrationNumber), [2, 1]);
});

test("concurrent registrations retry without allocating the same number", async () => {
  const db = database();
  const patients = [{ name: "Pessoa A", id: "a" }, { name: "Pessoa B", id: "b" }];
  const results = await Promise.all(patients.map(patient => assignPatientRegistrationNumbers(db, [patient])));
  assert.deepEqual(results.flat().map(patient => patient.registrationNumber).sort(), [1, 2]);
  const retries = await assignPatientRegistrationNumbers(db, patients);
  assert.deepEqual(retries, results.flat());
});

test("registration versions are valid UTC timestamps, including after older UUID versions", async () => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL)");
  sqlite.prepare("INSERT INTO clinic_state VALUES (?, ?, ?)").run("patient-registration", JSON.stringify({ lastNumber: 7, numbers: {} }), "853e53b7-85a6-4fef-a40d-2f888a54faf9");
  const db = { prepare(query) {
    const statement = sqlite.prepare(query);
    return { first: async () => statement.get(), bind: (...args) => ({ first: async () => statement.get(...args) }) };
  } };
  const [patient] = await assignPatientRegistrationNumbers(db, [{ name: "Paciente Teste", id: "sample" }]);
  assert.equal(patient.registrationNumber, 8);
  const { updated_at } = sqlite.prepare("SELECT updated_at FROM clinic_state").get();
  assert.equal(new Date(updated_at).toISOString(), updated_at);
});
