#!/usr/bin/env bash
# Tier-pinned Codex independent-review pass (SDD harness).
#
# Usage:  cat pkg.txt | scripts/codex-review.sh <review-deep|review-fast|review-legacy> "<prompt>"
#
#   review-deep   - whole-branch reviews + Sensitive-Path (schema, auth/crypto, API keys, public reader, storage) per-task reviews
#                   (strongest model, highest reasoning tier)
#   review-fast   - schema-only / mirror / UI-consumer / test-only per-task reviews
#                   (fast model, medium reasoning)
#   review-legacy - optional 3-way panel (previous-frontier model)
#
# The tier -> model/effort mapping lives in the LOCAL machine config at
# $CODEX_HOME/<profile>.config.toml (a Codex CLI "v2" profile file, NOT in this
# repo). Pinning an explicit profile here means a Codex CLI default change can't
# silently alter review behavior. All tiers run read-only with approvals never.
#
# CODING_STANDARDS.md is prepended to the prompt, so every review checks against it.
# Only the reviewer's final message reaches stdout; the full transcript goes to a log
# file whose path is printed on stderr.
set -euo pipefail

profile="${1:-}"
case "$profile" in
  review-deep|review-fast|review-legacy) ;;
  *)
    echo "usage: cat pkg.txt | $0 <review-deep|review-fast|review-legacy> \"<prompt>\"" >&2
    exit 2
    ;;
esac
shift
if [ $# -ne 1 ]; then
  echo "usage: cat pkg.txt | $0 $profile \"<prompt>\"" >&2
  exit 2
fi

root="$(git rev-parse --show-toplevel)"
prompt="$(cat "$root/CODING_STANDARDS.md")

---

$1"
log="$(mktemp "${TMPDIR:-/tmp}/codex-review-$profile.log.XXXXXX")"
last="$(mktemp "${TMPDIR:-/tmp}/codex-review-$profile.last.XXXXXX")"
echo "codex-review: transcript in $log" >&2

status=0
codex exec --profile "$profile" --sandbox read-only -C "$root" --output-last-message "$last" "$prompt" \
  >"$log" 2>&1 || status=$?
printf '%s\n' "$(cat "$last")"
rm -f "$last"
if [ "$status" -ne 0 ]; then
  echo "codex-review: codex exited $status; see $log" >&2
fi
exit "$status"
