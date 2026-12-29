import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { POST } from "../app/api/admin/restore-backup/route.ts";
import { buildDatabaseBackupWorkbook } from "../app/database-backup-xlsx.ts";
import { buildWorkbookProtectedBackupZip } from "../app/password-protected-backup.ts";
import { readClinicalWorkbook, readDatabaseBackupState } from "../app/read-database-backup.ts";
import { buildBackupRestorePlan } from "../app/backup-restore-plan.ts";

test("the original encrypted export restores its split state payload", async () => {
  const state = { savedMedicalNotes: { note: "Á & < > " + "a".repeat(31000) } };
  const workbook = buildDatabaseBackupWorkbook({
    format: "vivaclin-database-backup", formatVersion: 1, generatedAt: "2026-11-20T16:00:00Z",
    generatedBy: { id: 1, name: "Master Teste", username: "demo", role: "Master" },
    recordCounts: { clinic_state: 1 }, unavailableTables: [],
    tables: { clinic_state: [{ state_key: "main", updated_at: "2026-11-20", payload: JSON.stringify(state) }] },
  });
  const archive = await buildWorkbookProtectedBackupZip(workbook, "vivaclin-backup-teste.xlsx", "senha-de-teste");
  await assert.rejects(readDatabaseBackupState(archive, "incorreta"));
  assert.deepEqual(await readDatabaseBackupState(archive, "senha-de-teste"), state);
});

test("clinical spreadsheet source reads reference and content without using patient ID columns", async () => {
  const key = "2026-10-16-14:30 — Paciente Teste — Dra. Médica Teste";
  const state = { savedMedicalNotes: { [key]: "Evolução fictícia & observação. ".repeat(1800) + "Última linha." } };
  const workbook = buildDatabaseBackupWorkbook({
    format: "vivaclin-database-backup", formatVersion: 1, generatedAt: "2026-11-20T16:00:00Z",
    generatedBy: { id: 1, name: "Master Teste", username: "demo", role: "Master" },
    recordCounts: { clinic_state: 1 }, unavailableTables: [],
    tables: { clinic_state: [{ state_key: "main", updated_at: "2026-11-20", payload: JSON.stringify(state) }] },
  });
  const source = await readClinicalWorkbook(workbook, "");
  assert.deepEqual(source.savedMedicalNotes, state.savedMedicalNotes);
});

test("recovery keeps existing data, skips conflicts and remaps notes for a missing consultation", () => {
  const known = { id: 1, patientId: "p", patient: "Paciente Teste", date: "2026-11-16", time: "09:00", detail: "Clínico Geral • Médica Teste", status: "Finalizada" };
  const missing = { ...known, id: 2, time: "10:00" };
  const uncertain = { ...known, id: 3, patientId: "inexistente", time: "11:00" };
  const existing = { appointments: [known], savedMedicalNotes: { "consulta-id::1": "<p>Preservar registro atual</p>" } };
  const source = {
    appointments: [known, missing, uncertain, { ...known, id: 4, date: "2026-11-18" }],
    savedMedicalNotes: { "consulta-id::1": "<p>Registro antigo</p>", "consulta-id::2": "<p>Registro recuperado</p>" },
  };
  const patients = [{ id: "p", name: "Paciente Teste" }];
  const period = { from: "2026-11-01", through: "2026-11-17" };
  const plan = buildBackupRestorePlan(source, existing, patients, [], period);
  assert.deepEqual(plan.summary, { appointments: 1, notes: 1, evolutions: 0, skipped: 1, unmatchedClinicalReferences: 0 });
  assert.equal(plan.appointments[1].id, undefined);
  assert.equal(plan.savedMedicalNotes["consulta-id::1"], existing.savedMedicalNotes["consulta-id::1"]);
  assert.match(plan.savedMedicalNotes["2026-11-16-10:00-Paciente Teste-Médica Teste"], /Registro recuperado/);
  assert.deepEqual(buildBackupRestorePlan(source, plan, patients, [], period).summary, { appointments: 0, notes: 0, evolutions: 0, skipped: 1, unmatchedClinicalReferences: 0 });
});

test("legacy evolutions without a backup appointment are linked only to an unambiguous current consultation", () => {
  const appointment = { id: 8, patient: "Paciente Teste", date: "2026-10-16", time: "14:30", detail: "Geriatria • Dra. Médica Teste" };
  const key = "2026-10-16-14:30-PACIENTE TESTE-Dra. Medica Teste";
  const backup = { savedMedicalNotes: { [key]: "Texto recuperado." } };
  const period = { from: "2026-10-16", through: "2026-10-16" };
  const patients = [{ id: "p", name: "Paciente Teste" }];
  const recovered = buildBackupRestorePlan(backup, {}, patients, [appointment], period);
  assert.equal(recovered.summary.appointments, 0);
  assert.equal(recovered.summary.notes, 1);
  assert.match(recovered.savedMedicalNotes["consulta-id::8"], /Texto recuperado/);
  const ambiguous = buildBackupRestorePlan(backup, {}, patients, [appointment, { ...appointment, id: 9 }], period);
  assert.equal(ambiguous.summary.notes, 0);
  assert.equal(ambiguous.summary.unmatchedClinicalReferences, 1);
  assert.equal(buildBackupRestorePlan(backup, {}, patients, [], period).summary.unmatchedClinicalReferences, 1);
});

test("the restore endpoint previews without writing, rejects stale previews, and records successful import", async () => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
  const current = { patients: [{ id: "p", name: "Paciente Teste" }], appointments: [] };
  sqlite.prepare("INSERT INTO clinic_state VALUES ('main', ?, '2026-11-20T17:00:00.000Z', 1)").run(JSON.stringify(current));
  const previousEnv = globalThis.__VIVACLIN_ENV__;
  const previousReady = globalThis.__VIVACLIN_AUTH_READY__;
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_ENV__ = { DB: { prepare(query) {
    if (query.includes("FROM auth_sessions")) {
      return { bind: () => ({ first: async () => ({ id: 1, username: "master@example.test", display_name: "Master Teste", role: "Master", must_change_password: 0 }) }) };
    }
    const statement = sqlite.prepare(query);
    const bind = (...args) => ({
      first: async () => statement.get(...args),
      all: async () => ({ results: statement.all(...args) }),
    });
    return { ...bind(), bind };
  } } };
  const state = { appointments: [{ patientId: "p", patient: "Paciente Teste", date: "2026-11-16", time: "09:00", detail: "Clínico Geral • Dra. Teste", status: "Finalizada" }] };
  const workbook = buildDatabaseBackupWorkbook({
    format: "vivaclin-database-backup", formatVersion: 1, generatedAt: "2026-11-20T16:00:00Z",
    generatedBy: { id: 1, name: "Master Teste", username: "demo", role: "Master" },
    recordCounts: { clinic_state: 1 }, unavailableTables: [],
    tables: { clinic_state: [{ state_key: "main", payload: JSON.stringify(state) }] },
  });
  const zip = await buildWorkbookProtectedBackupZip(workbook, "vivaclin-backup-teste.xlsx", "senha-de-teste");
  const submit = (confirmation) => {
    const body = new FormData();
    body.set("backup", new File([zip], "backup.zip"));
    body.set("password", "senha-de-teste");
    body.set("from", "2026-11-01");
    body.set("through", "2026-11-17");
    if (confirmation) body.set("confirmation", confirmation);
    return POST(new Request("https://vivaclin.example.test/api/admin/restore-backup", {
      method: "POST", headers: { Cookie: "vivaclin_session=session" }, body,
    }));
  };
  const read = () => JSON.parse(sqlite.prepare("SELECT payload FROM clinic_state").get().payload);
  try {
    const response = await submit();
    assert.equal(response.status, 200);
    const preview = await response.json();
    assert.equal(preview.summary.appointments, 1);
    assert.deepEqual(read(), current);
    sqlite.exec("UPDATE clinic_state SET updated_at = '2026-11-20T17:01:00.000Z'");
    assert.equal((await submit(preview.token)).status, 409);
    assert.deepEqual(read(), current);
    const renewed = await (await submit()).json();
    const applied = await (await submit(renewed.token)).json();
    assert.equal(applied.applied, true);
    assert.equal(read().appointments.length, 1);
    assert.equal(read().administrativeAudits["Importação de backups"][0].user, "Master Teste");
    assert.equal((await (await submit()).json()).summary.appointments, 0);
  } finally {
    globalThis.__VIVACLIN_ENV__ = previousEnv;
    globalThis.__VIVACLIN_AUTH_READY__ = previousReady;
    sqlite.close();
  }
});
