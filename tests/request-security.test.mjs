import assert from "node:assert/strict";
import test from "node:test";
import {
  requestBodyExceedsLimit,
  requestBodyLimit,
  requestHasTrustedMutationOrigin,
} from "../app/request-security.ts";

test("unsafe API methods require the exact site origin", () => {
  const sameOrigin = new Request("https://vivaclin.example/api/clinic-state", {
    method: "PUT",
    headers: { Origin: "https://vivaclin.example" },
  });
  const crossOrigin = new Request("https://vivaclin.example/api/clinic-state", {
    method: "PUT",
    headers: { Origin: "https://attacker.example" },
  });
  const missingOrigin = new Request("https://vivaclin.example/api/clinic-state", { method: "PUT" });
  const safeRead = new Request("https://vivaclin.example/api/clinic-state", { method: "GET" });

  assert.equal(requestHasTrustedMutationOrigin(sameOrigin), true);
  assert.equal(requestHasTrustedMutationOrigin(crossOrigin), false);
  assert.equal(requestHasTrustedMutationOrigin(missingOrigin), false);
  assert.equal(requestHasTrustedMutationOrigin(safeRead), true);
});

test("Next accepts the matching browser origin when the listener URL differs", () => {
  const mutation = (origin, host) => new Request("http://internal:3000/api/clinic-state", {
    method: "PUT", headers: { Origin: origin, Host: host },
  });
  assert.equal(requestHasTrustedMutationOrigin(mutation("http://127.0.0.1:3127", "127.0.0.1:3127"), true), true);
  assert.equal(requestHasTrustedMutationOrigin(mutation("https://clinic.example", "clinic.example"), true), true);
  assert.equal(requestHasTrustedMutationOrigin(mutation("http://127.0.0.1:3128", "127.0.0.1:3127"), true), false);
  assert.equal(requestHasTrustedMutationOrigin(mutation("http://clinic.example", "clinic.example"), true), false);
});

test("sensitive routes reject bodies above their individual limit", () => {
  assert.equal(requestBodyLimit("/api/auth/login"), 8_192);
  assert.equal(requestBodyLimit("/api/users/access"), 16_384);
  assert.equal(requestBodyLimit("/api/patients/manage"), 262_144);
  assert.equal(requestBodyLimit("/api/clinic-state"), 2_100_000);
  const oversized = new Request("https://vivaclin.example/api/auth/login", {
    method: "POST",
    headers: { "Content-Length": "8193" },
  });
  const accepted = new Request("https://vivaclin.example/api/auth/login", {
    method: "POST",
    headers: { "Content-Length": "8192" },
  });
  assert.equal(requestBodyExceedsLimit(oversized), true);
  assert.equal(requestBodyExceedsLimit(accepted), false);
});
