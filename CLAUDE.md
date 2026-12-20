# Wedding Gazette — agent rules

A single-editor Next.js 15 app for designing a personalized wedding newspaper: freeform page editor, AI writing assistant, photos, crossword, press-ready PDF, and a public web edition. The owner's hosted copy at wedding-gazette.onrender.com is shut down; `render.yaml` still deploys `master` for anyone who hosts their own.

## Read first

- Spec: `docs/superpowers/specs/2026-09-27-wedding-gazette-design.md` (section 12 lists build-time decisions).
- Current wave spec: `docs/superpowers/specs/2026-09-28-ai-connections-images-layout-design.md`.
- Contracts: `docs/superpowers/plans/2026-09-27-mvp-contracts.md`.
- `README.md` for setup, tests, and deploy.

## Owner's standing rules

- **Keep it simple.** Test the common cases; fix problems directly. No edge-case matrices, no speculative abstractions.
- **Print is pure black and white.** No hue anywhere on a page; photos are halftone or grayscale.
- **Tone is mixed by section**: warm and dignified for real stories; deadpan comedy for ads and extras.
- **The web edition is public.** Anything under `/read/*` or `/api/read/*` must go through `src/reader/publicView.ts` (placed content only, no transcripts, no storage keys).
- Positions are stored in inches, never px. Updates are immutable. Files stay under 400 lines.

## Commands

| What | Command |
|---|---|
| All gates in order, with the PR summary lines | `E2E_PORT=<port> npm run gates` |
| Dev server | `npm run dev -- -p <port>` |
| Unit tests | `npx vitest run` |
| Integration tests (needs the Docker DB) | `npx vitest run --config vitest.integration.config.mts` |
| E2E (needs `AI_PROVIDER="fake"` in `.env`) | `E2E_PORT=<port> npx playwright test` |
| Typecheck | `npx tsc --noEmit` |
| Lint | `npm run lint` |
| Build | `npm run build` |

Local gate gotchas (lock file, Playwright browser, `INTERNAL_URL`, reused dev server): README "Local gates".

Vitest thread workers sometimes time out at startup while `next dev` is compiling. Re-run before diagnosing; a real failure repeats.

On Windows, the Bash tool strips backslashes inside heredocs. Write files with regexes or escapes using the file editor, not `cat <<EOF`.

## Parallel sessions

Work may run as several concurrent agent sessions, each in its own git worktree. In every session:

- **Your database and port are yours alone.** Your `.env` points `DATABASE_URL` at your own database `gazette_<label>` on the local container (`localhost:55433`), and you run the dev server and e2e on your own port. Confirm the `prisma migrate` datasource line names YOUR database before any migration. Never use `gazette`, port 3000, or anything that is not localhost.
- **Sensitive surfaces take the deep review tier:** `prisma/**`, `src/auth/**`, `src/middleware.ts`, `src/lib/clientIp.ts`, `src/settings/**` and anything handling API keys, `src/reader/**`, `src/app/read/**`, `src/app/api/read/**`, `src/photos/storage.ts`, `Dockerfile`, `render.yaml`, `.github/workflows/**`, and `package-lock.json`. Independent review: `git diff origin/master...HEAD | scripts/codex-review.sh review-deep "<prompt>"` (pipe the diff on stdin; an unpiped run hangs). Everything else: `review-fast`. The script prepends `CODING_STANDARDS.md` to the prompt and prints only the reviewer's final message; the full transcript goes to a log file named on stderr. Put a `VERDICT: <verdict> @ <head SHA>` line in every PR body; any push after the review voids it.
- **Re-review after a push:** classify every file changed since the last approved SHA (`git diff --name-only --no-renames <approved SHA>..HEAD`, so a moved file counts at both paths), not just the latest push. If they are all tests (`e2e/**`, `*.test.ts(x)`), run `review-fast` on that delta: `git diff <approved SHA>..HEAD | scripts/codex-review.sh review-fast "<prompt>"`. If any other file is in it (`src/`, a sensitive path, `package.json`, docs, scripts), re-run the branch's own tier (review-deep where it is sensitive) on the whole branch.
- **Gates:** put the `npm run gates` summary lines in your PR body. An empty or skipped gate never reads as passing.
- **Never merge or deploy.** Merging to `master` deploys to production automatically. Never print secrets, `.env` contents, API keys, or connection strings.

## Agent skills

### Issue tracker

Issues live in GitHub Issues on `ryanlawyer/wedding-gazette` (via `gh`). See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
