#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
project_root="$(cd "${script_dir}/.." && pwd)"
next_cli="${project_root}/node_modules/next/dist/bin/next"
routes_manifest="${project_root}/.next/routes-manifest.json"

if [[ ! -f "${next_cli}" ]]; then
  echo "Next.js is unavailable. Run the configured Vercel install command before building." >&2
  exit 69
fi

echo "Vivaclin deploy source v9.7.0: Next.js/Vercel target confirmed."
node "${next_cli}" build --webpack

if [[ ! -f "${routes_manifest}" ]]; then
  echo "Next.js finished without .next/routes-manifest.json." >&2
  echo "Refusing to publish an artifact that Vercel cannot deploy." >&2
  exit 66
fi

echo "Vivaclin deploy source v9.7.0: .next/routes-manifest.json verified."
