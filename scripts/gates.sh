#!/usr/bin/env bash
# Run every gate in order and print the summary lines a PR body needs.
#
# Usage:  E2E_PORT=<your port> npm run gates
#
# Frees E2E_PORT first, so e2e starts a fresh dev server on the current code.
# Runs lint, tsc, unit, integration, build, e2e (each even if an earlier one fails),
# keeps full logs in a temp directory, and exits non-zero if any gate failed.
set -uo pipefail

if [ -z "${E2E_PORT:-}" ]; then
  echo "Set E2E_PORT to your briefed port, e.g. E2E_PORT=3107 npm run gates" >&2
  exit 2
fi
if ! [[ $E2E_PORT =~ ^[0-9]+$ ]]; then
  echo "E2E_PORT must be a port number, got: $E2E_PORT" >&2
  exit 2
fi

cd "$(dirname "$0")/.."
sha=$(git rev-parse --short HEAD)
[ -n "$(git status --porcelain)" ] && sha="$sha + uncommitted changes"
logs=$(mktemp -d "${TMPDIR:-/tmp}/gazette-gates.XXXXXX")

# Kill whatever listens on the port by PID; a pattern match (pkill -f) can kill this script's own shell.
command -v lsof >/dev/null || { echo "gates.sh needs lsof to free the port" >&2; exit 2; }
lsof -ti "tcp:$E2E_PORT" -sTCP:LISTEN | xargs -r kill
for _ in $(seq 20); do
  lsof -ti "tcp:$E2E_PORT" -sTCP:LISTEN >/dev/null || break
  sleep 0.5
done
if lsof -ti "tcp:$E2E_PORT" -sTCP:LISTEN >/dev/null; then
  echo "Port $E2E_PORT is still in use; stop that process and re-run" >&2
  exit 2
fi

lines=()
failed=0

# Strip ANSI colours so the summary greps work on tool output.
plain() { sed -E 's/\x1b\[[0-9;]*m//g' "$1"; }

run_gate() {
  local name=$1; shift
  local log="$logs/$name.log"
  echo "== $name: $*"
  "$@" >"$log" 2>&1
  local code=$?
  local summary
  case $name in
    lint) summary=$(plain "$log" | grep -E '[0-9]+ problems? \(' | tail -1 | sed -E 's/^[^0-9]*//'); summary=${summary:-"0 problems"} ;;
    tsc) summary=$(grep -c 'error TS' "$log"); summary="$summary errors" ;;
    unit|integration) summary=$(plain "$log" | grep -E '^ *(Test Files|Tests) ' | sed -E 's/ +/ /g; s/^ //' | paste -sd ';' - | sed 's/;/; /') ;;
    e2e) summary=$(plain "$log" | grep -E '^ +[0-9]+ (passed|failed|flaky|skipped|did not run)' | sed -E 's/^ +//' | paste -sd ',' - | sed 's/,/, /g') ;;
    *) summary="" ;;
  esac
  # A test gate with no passed tests did not really run: never let it read as passing.
  if [ -z "$summary" ] && [ "$name" != build ]; then
    summary="no summary found"
    [ $code -eq 0 ] && code=1
  fi
  case $name in
    unit|integration|e2e) [[ $summary == *" passed"* ]] || { [ $code -eq 0 ] && code=1; } ;;
  esac
  local result=pass
  [ $code -ne 0 ] && { result="FAIL (exit $code)"; failed=1; }
  lines+=("- $name: $result${summary:+ — $summary}")
}

run_gate lint npm run lint
run_gate tsc npx tsc --noEmit
run_gate unit npx vitest run
run_gate integration npx vitest run --config vitest.integration.config.mts
run_gate build npm run build
run_gate e2e npx playwright test

echo
echo "Gates at \`$sha\`:"
printf '%s\n' "${lines[@]}"
echo "(full logs: $logs)"
exit $failed
