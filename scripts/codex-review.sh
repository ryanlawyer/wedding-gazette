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

exec codex exec --profile "$profile" --sandbox read-only -C "$(git rev-parse --show-toplevel)" "$@"
