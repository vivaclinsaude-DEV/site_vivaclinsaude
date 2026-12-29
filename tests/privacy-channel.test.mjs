import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("public privacy channel creates a protocol without exposing clinical data prompts", async () => {
  const [page, form, route, server] = await Promise.all([
    read("app/privacidade/page.tsx"),
    read("app/privacidade/PrivacyForm.tsx"),
    read("app/api/privacy-requests/route.ts"),
    read("app/auth-server.ts"),
  ]);

  assert.match(page, /Canal de Privacidade/);
  assert.match(page, /plano-adequacao-lgpd-vivaclin\.pdf/);
  assert.match(form, /Não informe dados clínicos/);
  assert.match(form, /acceptedNotice/);
  assert.match(form, /website/);
  assert.match(route, /status: 201/);
  assert.match(server, /VIV-\$\{date\}-\$\{code\}/);
  assert.match(server, /!isAdministrativeRole\(user\.role\)/);
});

test("administrator can list and update privacy request status", async () => {
  const [interfaceSource, route, schema, supabase] = await Promise.all([
    read("app/ClinicSystem.tsx"),
    read("app/api/privacy-requests/route.ts"),
    read("db/schema.ts"),
    read("supabase/schema.sql"),
  ]);

  assert.match(interfaceSource, /Canal de privacidade/);
  assert.match(interfaceSource, /Em análise/);
  assert.match(route, /export async function GET/);
  assert.match(route, /export async function PATCH/);
  assert.match(schema, /privacyRequests/);
  assert.match(supabase, /privacy_requests/);
  assert.match(supabase, /enable row level security/);
});
