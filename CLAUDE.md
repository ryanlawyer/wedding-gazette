# Wedding Gazette — agent rules

A single-editor Next.js 15 app for designing a personalized wedding newspaper: freeform page editor, AI writing assistant, photos, crossword, press-ready PDF, and a public web edition. Live at https://wedding-gazette.onrender.com (auto-deploys from `master`).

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
| Dev server | `npm run dev -- -p <port>` |
| Unit tests | `npx vitest run` |
| Integration tests (needs the Docker DB) | `npx vitest run --config vitest.integration.config.mts` |
| E2E (needs `AI_PROVIDER="fake"` in `.env`) | `E2E_PORT=<port> npx playwright test` |
| Typecheck | `npx tsc --noEmit` |
| Lint | `npm run lint` |
| Build | `npm run build` |

Vitest thread workers sometimes time out at startup while `next dev` is compiling. Re-run before diagnosing; a real failure repeats.

On Windows, the Bash tool strips backslashes inside heredocs. Write files with regexes or escapes using the file editor, not `cat <<EOF`.

## Parallel sessions

Work may run as multiple concurrent agent sessions, each in its own git worktree, coordinated by a hub session. If you are a feature session:

- **One task, one worktree, one branch.** You work ONLY in your assigned worktree (a sibling directory named `wt-gazette-<name>`), on your briefed chunk, on your owned surfaces. The canonical checkout (`wedding-gazette/`) stays on `master` and never hosts work. If you find yourself in it, or it is on a feature branch, say so before doing anything.
- **Your brief is `SESSION_PROMPT.md` in your worktree root** — everything below its `---` rule. It names your chunk, owned surfaces, off-limits paths, gates, review tier, caps, and exit condition. Caps are mechanical, not advisory: "at most 3 review rounds" means three. The file is locally excluded from git; never commit it.
- **Your database and port are yours alone.** Your `.env` points `DATABASE_URL` at your own database `gazette_<label>` on the local container (`localhost:55433`), and you run the dev server and e2e on your briefed port. Confirm the `prisma migrate` datasource line names YOUR database before any migration. Never use `gazette` (the canonical checkout's database), port 3000, or anything that is not localhost.
- **Out-of-surface edits require a hub ack BEFORE the first edit.** Message the hub by its exact session name and wait; work on something else meanwhile. Adjacent work you discover goes in your report; never start it. Spec files under `docs/superpowers/specs/` are never edited by a session — report spec problems in the PR description.
- **Sensitive surfaces take the deep review tier:** `prisma/**`, `src/auth/**`, `src/middleware.ts`, `src/lib/clientIp.ts`, `src/settings/**` and anything handling API keys, `src/reader/**`, `src/app/read/**`, `src/app/api/read/**`, `src/photos/storage.ts`, `Dockerfile`, `render.yaml`, `.github/workflows/**`, and `package-lock.json`. Independent review: `git diff origin/master...HEAD | scripts/codex-review.sh review-deep "<prompt>"` (pipe the diff on stdin; an unpiped run hangs). Everything else: `review-fast`. The script prepends `CODING_STANDARDS.md` to the prompt and prints only the reviewer's final message; the full transcript goes to a log file named on stderr. Put a `VERDICT: <verdict> @ <head SHA>` line in every PR body; any push after the review voids it.
- **Re-review after a push:** classify every file changed since the last approved SHA (`git diff --name-only --no-renames <approved SHA>..HEAD`, so a moved file counts at both paths), not just the latest push. If they are all tests (`e2e/**`, `*.test.ts(x)`), run `review-fast` on that delta: `git diff <approved SHA>..HEAD | scripts/codex-review.sh review-fast "<prompt>"`. If any other file under `src/` or any sensitive path is in it, re-run the branch's own tier (review-deep where it is sensitive) on the whole branch.
- **Gates:** run the gate set your brief quotes and put the summary lines in your report and PR body. An empty or skipped gate never reads as passing.
- **Open PRs ready (not draft), report per your exit condition, and STOP.** You do not merge, deploy, or tear down — the hub does. Merging to `master` deploys to production automatically. Never print secrets, `.env` contents, API keys, or connection strings.
