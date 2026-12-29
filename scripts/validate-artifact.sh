#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ "${SITES_ENV_READY:-}" != "1" ]]; then
  exec bash "${script_dir}/sites-env.sh" -- bash "$0" "$@"
fi

worker="${SITES_PROJECT_ROOT}/dist/server/index.js"
hosting="${SITES_PROJECT_ROOT}/dist/.openai/hosting.json"
migration="${SITES_PROJECT_ROOT}/dist/.openai/drizzle/0004_complete_auth_bootstrap.sql"
journal="${SITES_PROJECT_ROOT}/dist/.openai/drizzle/meta/_journal.json"

[[ -f "${worker}" ]] || {
  echo "Missing Sites Worker entry: dist/server/index.js" >&2
  exit 66
}
[[ -f "${hosting}" ]] || {
  echo "Missing packaged Sites manifest: dist/.openai/hosting.json" >&2
  exit 66
}
[[ -f "${migration}" ]] || {
  echo "Missing packaged D1 authentication bootstrap migration." >&2
  exit 66
}
[[ -f "${journal}" ]] || {
  echo "Missing packaged D1 migration journal." >&2
  exit 66
}

node --input-type=module - "${worker}" "${hosting}" "${migration}" "${journal}" <<'NODE'
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const [workerPath, hostingPath, migrationPath, journalPath] = process.argv.slice(2);
JSON.parse(await readFile(hostingPath, "utf8"));
const migration = await readFile(migrationPath, "utf8");
const journal = JSON.parse(await readFile(journalPath, "utf8"));

for (const table of [
  "auth_users",
  "auth_sessions",
  "password_recovery_codes",
  "first_access_codes",
  "clinic_state",
]) {
  if (!migration.includes(`CREATE TABLE IF NOT EXISTS \`${table}\``)) {
    throw new Error(`D1 authentication bootstrap is missing ${table}`);
  }
}
if (!journal.entries?.some((entry) => entry.tag === "0004_complete_auth_bootstrap")) {
  throw new Error("D1 migration journal does not include the authentication bootstrap");
}

const workerUrl = pathToFileURL(workerPath);
workerUrl.searchParams.set("sites-validation", `${process.pid}-${Date.now()}`);
const worker = await import(workerUrl.href);
if (!worker.default || typeof worker.default.fetch !== "function") {
  throw new Error("dist/server/index.js must have an ESM default export with fetch(request, env, ctx)");
}
NODE

echo "Validated Sites artifact: Worker, manifest and complete D1 authentication bootstrap are present."
