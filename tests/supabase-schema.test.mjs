import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const schemaUrl = new URL("../supabase/schema.sql", import.meta.url);
const structuredSchemaUrl = new URL("../supabase/schema_structured.sql", import.meta.url);
const grantsMigrationUrl = new URL("../supabase/MIGRACAO_GRANTS_SERVICE_ROLE_V32.sql", import.meta.url);

test("Supabase authentication schema uses PostgreSQL booleans", async () => {
  const schema = await readFile(schemaUrl, "utf8");

  assert.match(schema, /\bactive boolean not null default true\b/i);
  assert.match(
    schema,
    /\bmust_change_password boolean not null default true\b/i,
  );
  assert.doesNotMatch(schema, /insert\s+into\s+public\.auth_users/i);
  assert.doesNotMatch(schema, /password_hash[\s\S]*values/i);
  assert.doesNotMatch(
    schema,
    /'Administrador'\s*,\s*[01]\s*,[\s\S]*?\s*,\s*[01]\s*,/i,
  );
  assert.match(schema, /notify pgrst,\s*'reload schema'\s*;/i);
});

test("Supabase grants explicit server-only access for current and future tables", async () => {
  const [schema, structuredSchema, grantsMigration] = await Promise.all([
    readFile(schemaUrl, "utf8"),
    readFile(structuredSchemaUrl, "utf8"),
    readFile(grantsMigrationUrl, "utf8"),
  ]);

  for (const sql of [schema, structuredSchema, grantsMigration]) {
    assert.match(sql, /grant usage on schema public to service_role/i);
    assert.match(sql, /alter default privileges for role postgres in schema public[\s\S]*grant select, insert, update, delete on tables to service_role/i);
    assert.match(sql, /grant usage, select on sequences to service_role/i);
    assert.doesNotMatch(sql, /grant[\s\S]{0,120}\bto\s+(?:anon|authenticated)\b/i);
  }
  assert.match(grantsMigration, /grant select, insert, update, delete on all tables in schema public to service_role/i);
  assert.match(grantsMigration, /drop constraint if exists auth_users_role_check/i);
  assert.match(grantsMigration, /'Administrador', 'Gerente', 'Usuário', 'Profissional', 'Marketing'/i);
  assert.match(grantsMigration, /to_regclass\(format\('public\.%I', table_name\)\)/i);
  assert.match(grantsMigration, /'auth_users'[\s\S]*'privacy_requests'/i);
  assert.match(grantsMigration, /revoke all on table public\.%I from anon, authenticated/i);
  assert.match(grantsMigration, /notify pgrst,\s*'reload schema'/i);
});
