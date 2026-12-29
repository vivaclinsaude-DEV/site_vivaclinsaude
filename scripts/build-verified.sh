#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Algumas configurações antigas da Vercel sobrescrevem o buildCommand do
# vercel.json e executam diretamente `npm run build`. Detecte esse ambiente
# antes de preparar o runtime Vinext para sempre gerar a pasta `.next`.
build_root="${VIVACLIN_BUILD_ROOT:-$(pwd -P)}"
initial_root="${INIT_CWD:-}"
if [[
  "${VERCEL:-}" == "1" ||
  -n "${VERCEL_ENV:-}" ||
  -n "${VERCEL_URL:-}" ||
  -n "${VERCEL_GIT_PROVIDER:-}" ||
  -n "${NOW_BUILDER:-}" ||
  "${build_root}" == /vercel/* ||
  "${initial_root}" == /vercel/*
]]; then
  exec bash "${script_dir}/vercel-build.sh"
fi

if [[ "${SITES_ENV_READY:-}" != "1" ]]; then
  exec bash "${script_dir}/sites-env.sh" -- bash "$0" "$@"
fi

command -v timeout >/dev/null || {
  echo "build-verified.sh requires GNU timeout." >&2
  exit 69
}

vinext="${SITES_PROJECT_ROOT}/node_modules/.bin/vinext"
if [[ ! -x "${vinext}" ]]; then
  echo "vinext is unavailable. Run npm run install:ci and wait for it to finish before building." >&2
  exit 69
fi

echo "Running bounded vinext build..."
echo "Vivaclin build source v9.7.0: Sites/Vinext target detected."
timeout \
  --signal=TERM \
  --kill-after="${SITES_BUILD_KILL_AFTER:-10s}" \
  "${SITES_BUILD_TIMEOUT:-3m}" \
  "${vinext}" build

bash "${script_dir}/validate-artifact.sh"
