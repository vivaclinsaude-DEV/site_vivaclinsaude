import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { clinicStateWriteIsAuthorized } from "../app/clinic-state-access.ts";
import { clearRateLimit, consumeRateLimit } from "../app/server-rate-limit.ts";

const user = (role) => ({ id: 1, username: "perfil@vivaclin.test", name: "Perfil", role, mustChangePassword: false });

test("rate limiter blocks repeated attempts and can be cleared", () => {
  const key = `test:${crypto.randomUUID()}`;
  const policy = { maxAttempts: 2, windowMs: 60_000, blockMs: 60_000 };
  assert.equal(consumeRateLimit(key, policy, 1_000).allowed, true);
  assert.equal(consumeRateLimit(key, policy, 1_001).allowed, true);
  assert.equal(consumeRateLimit(key, policy, 1_002).allowed, false);
  clearRateLimit(key);
  assert.equal(consumeRateLimit(key, policy, 1_003).allowed, true);
});

test("server permissions reject privileged state changes from reception", () => {
  const current = { appointments: [], configItems: { Convênios: [] }, users: [], administrativeAudits: {} };
  assert.equal(clinicStateWriteIsAuthorized(current, { appointments: [{ id: 1 }] }, user("Usuário")), true);
  assert.equal(clinicStateWriteIsAuthorized(current, { configItems: { Convênios: [{ name: "Invasor" }] } }, user("Usuário")), false);
  assert.equal(clinicStateWriteIsAuthorized(current, { users: [{ role: "Administrador" }] }, user("Usuário")), false);
  assert.equal(clinicStateWriteIsAuthorized(current, { configItems: { Convênios: [{ name: "IPSM" }] } }, user("Administrador")), true);
  assert.equal(clinicStateWriteIsAuthorized(current, { appointments: [{ id: 2 }] }, user("Marketing")), false);
  assert.equal(clinicStateWriteIsAuthorized(current, { configItems: { Convênios: [] } }, user("Marketing")), false);
});

test("security release has strong password derivation, session rotation and headers", async () => {
  const [auth, worker, nextConfig, login] = await Promise.all([
    readFile(new URL("../app/auth-server.ts", import.meta.url), "utf8"),
    readFile(new URL("../worker/index.ts", import.meta.url), "utf8"),
    readFile(new URL("../next.config.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/auth/login/route.ts", import.meta.url), "utf8"),
  ]);
  assert.match(auth, /PBKDF2_ITERATIONS = 100_000/);
  assert.doesNotMatch(auth, /600_000/);
  assert.match(auth, /DELETE FROM auth_sessions WHERE user_id = \?/);
  assert.doesNotMatch(auth, /juberr1994@gmail\.com|v0rxK3aY/);
  assert.match(login, /consumeRateLimit/);
  assert.match(auth, /PREVIEW_SESSION_SECONDS = 60 \* 60/);
  assert.match(auth, /SameSite=Strict; Priority=High/);
  for (const source of [worker, nextConfig]) {
    assert.match(source, /Content-Security-Policy/);
    assert.match(source, /frame-ancestors 'self' https:\/\/chatgpt\.com https:\/\/\*\.chatgpt\.com/);
    assert.doesNotMatch(source, /X-Frame-Options/);
    assert.match(source, /Strict-Transport-Security/);
    assert.match(source, /X-Permitted-Cross-Domain-Policies/);
    assert.match(source, /Origin-Agent-Cluster/);
  }
  assert.match(worker, /requestHasTrustedMutationOrigin/);
  assert.match(worker, /requestBodyExceedsLimit/);
});
