import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const journalUrl = new URL("../drizzle/meta/_journal.json", import.meta.url);
const bootstrapUrl = new URL(
  "../drizzle/0004_complete_auth_bootstrap.sql",
  import.meta.url,
);

test("D1 migration journal includes every application migration", async () => {
  const journal = JSON.parse(await readFile(journalUrl, "utf8"));
  assert.deepEqual(
    journal.entries.map((entry) => entry.tag),
    [
      "0000_sturdy_thunderball",
      "0001_auth_repair",
      "0002_recovery_and_persistence",
      "0003_first_access_verification",
      "0004_complete_auth_bootstrap",
      "0005_jittery_jubilee",
      "0006_overjoyed_charles_xavier",
    ],
  );
});

test("D1 bootstrap can repair every required authentication table", async () => {
  const migration = await readFile(bootstrapUrl, "utf8");
  for (const table of [
    "auth_users",
    "auth_sessions",
    "password_recovery_codes",
    "first_access_codes",
    "clinic_state",
  ]) {
    assert.match(
      migration,
      new RegExp(`CREATE TABLE IF NOT EXISTS \\\`${table}\\\``, "i"),
    );
  }
  assert.doesNotMatch(migration, /insert\s+(?:or\s+ignore\s+)?into\s+`auth_users`/i);
});
