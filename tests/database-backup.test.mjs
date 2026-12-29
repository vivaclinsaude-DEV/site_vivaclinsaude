import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("database backup is restricted to administrators and downloads an AES-encrypted ZIP containing a password-protected workbook", async () => {
  const [server, route, workbook, protectedZip] = await Promise.all([
    read("app/auth-server.ts"),
    read("app/api/admin/database-backup/route.ts"),
    read("app/database-backup-xlsx.ts"),
    read("app/password-protected-backup.ts"),
  ]);

  assert.match(server, /!isAdministrativeRole\(user\.role\)/);
  assert.match(server, /SELECT \* FROM \$\{table\}/);
  assert.match(server, /BACKUP_CORE_TABLES_UNAVAILABLE/);
  assert.match(route, /Content-Disposition/);
  assert.match(route, /application\/zip/);
  assert.match(route, /Content-Length/);
  assert.match(route, /buildDatabaseBackupWorkbook/);
  assert.match(route, /generateBackupPassword/);
  assert.match(route, /X-Vivaclin-Backup-Password/);
  assert.doesNotMatch(route, /WORKBOOK_PASSWORD/);
  assert.doesNotMatch(route, /proteção do arquivo não está configurada/i);
  assert.match(route, /private, no-store, max-age=0/);
  assert.match(protectedZip, /officeCrypto\.encrypt/);
  assert.match(protectedZip, /encryptionStrength: 3/);
  assert.match(protectedZip, /password,/);
  assert.match(protectedZip, /crypto\.getRandomValues/);
  assert.match(protectedZip, /new Uint8ArrayReader\(protectedWorkbook\)/);
  assert.match(protectedZip, /bufferedWrite: true/);
  assert.match(protectedZip, /dataDescriptor: false/);
  assert.match(protectedZip, /msDosCompatible: true/);
  assert.match(protectedZip, /versionMadeBy: 20/);
  assert.match(workbook, /Historico Consultas/);
  assert.match(workbook, /Movimentacoes Agenda/);
  assert.match(workbook, /scheduleChangeRows/);
  assert.match(workbook, /storedScheduleChangeRows/);
  assert.match(workbook, /payload\.appointmentScheduleChanges/);
  assert.match(workbook, /Cancelamentos solicitados pelo Paciente/);
  assert.match(workbook, /Conteudo Completo/);
  assert.match(workbook, /Pacientes/);
});

test("settings exposes a local backup action and Supabase export is paginated", async () => {
  const [interfaceSource, supabase] = await Promise.all([
    read("app/ClinicSystem.tsx"),
    read("app/supabase-database.ts"),
  ]);

  assert.match(interfaceSource, /Backup do banco de dados/);
  assert.match(interfaceSource, /\/api\/admin\/database-backup/);
  assert.match(interfaceSource, /Gerar e baixar backup/);
  assert.doesNotMatch(interfaceSource, /senha definida|senha fixa/i);
  assert.match(interfaceSource, /X-Vivaclin-Backup-Password/);
  assert.match(interfaceSource, /Copiar senha/);
  assert.doesNotMatch(interfaceSource, /Senha do administrador/);
  assert.match(interfaceSource, /URL\.createObjectURL\(blob\)/);
  assert.match(interfaceSource, /blob\.slice\(0, 4\)/);
  assert.match(interfaceSource, /URL\.revokeObjectURL\(downloadUrl\)/);
  assert.match(supabase, /const pageSize = 1_000/);
  assert.match(supabase, /offset: String\(offset\)/);
});

test("daily agenda lists only active professionals with a registered specialty", async () => {
  const interfaceSource = await read("app/ClinicSystem.tsx");
  assert.match(interfaceSource, /professionals\.filter\(item => item\.active && professionalSpecialties\(item\)\.length > 0\)/);
});
