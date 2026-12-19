# Wedding Gazette

Design a personalized newspaper for a wedding (or any event): lay out pages freely, write stories with an AI assistant, add photos and a crossword, export a press-ready PDF, and share a web edition.

## What it does

- **Onboarding** (`/editor/new`): facts about the couple, a look (1970s tabloid, 1950s weekly, 1920s broadsheet), and a masthead name with AI suggestions. The front page is laid out for you.
- **Editor**: 11 × 17 in tabloid pages. Drag, resize, rotate, and snap blocks; undo and redo; autosave. Page layouts for the front page, society page, classifieds, extras, and puzzles.
- **Writing assistant**: per story it interviews you, drafts in newspaper voice, and rewrites (shorter, longer, funnier, more formal, fit the box). It also writes ads, fills extras (weather, horoscope, schedule, menu), writes crossword clues, and suggests mastheads.
- **Photos**: upload JPEG, PNG, WebP, or HEIC. Printed in black and white (halftone or grayscale) with a resolution check.
- **Crossword**: built from your own words; the AI writes clues. An answer-key option is included.
- **Export**: a PDF at 11.25 × 17.25 in (trim plus 1/8 in bleed) with fonts embedded, plus checks before printing (multiple of 4 pages, blurry photos, text that does not fit).
- **Web edition**: `/read/<slug>` shows the pages and a plain article view for phones. No login needed.

## Run it locally

Requirements: Node 24, Docker.

```bash
npm install
cp .env.example .env
```

Edit `.env`: set a passphrase, a random 32+ character `SESSION_SECRET`, and either `ANTHROPIC_API_KEY` (real writing) or `AI_PROVIDER="fake"` (canned text). To add AI connections on the Settings page, also set `SETTINGS_ENCRYPTION_KEY` (32 random bytes, base64) — it encrypts saved provider keys; generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.

```bash
npm run db:up
npx prisma migrate dev
npx playwright install chromium
npm run dev
```

Open http://localhost:3000 and log in with the passphrase. If you run the dev server on another port (`npm run dev -- -p 3109`), set `INTERNAL_URL="http://127.0.0.1:3109"` in `.env` (your port) so PDF export and Polish screenshot the right server.

## Tests

```bash
npm test
```

```bash
npm run test:integration
```

```bash
npm run test:e2e
```

The integration and end-to-end tests need the Docker database. The end-to-end tests need `AI_PROVIDER="fake"` in `.env`.

## Local gates

```bash
E2E_PORT=3109 npm run gates
```

Runs lint, typecheck, unit, integration, build, and end-to-end tests in order and prints one summary line per gate under the commit it ran at. It first stops whatever is listening on `E2E_PORT`, so the end-to-end tests start a fresh dev server. Gotchas:

- `npm install` rewrites `package-lock.json`. Unless you changed dependencies, revert it: `git checkout package-lock.json`.
- The first end-to-end run on a machine needs `npx playwright install chromium`.
- Comment out `INTERNAL_URL` in `.env` before running the gates. The end-to-end tests set it themselves; left in `.env`, it fails a unit test and the PDF export integration test when no dev server is running. Without it, the PDF export integration test is skipped; to run it, start a dev server and follow the comment at the top of `src/mcp/tools/export.integration.test.ts`.
- A dev server you started yourself and left running is reused by the end-to-end tests. If you edit files while it runs, it can serve a mix of old and new code; stop it (or use `npm run gates`, which does) before trusting a result.

## Deploy to Render

`render.yaml` creates a Postgres database and a Docker web service with a 5 GB disk for photos and PDFs. In the Render dashboard, create a Blueprint from this repo, then set `EDITOR_PASSPHRASE` and `ANTHROPIC_API_KEY`. Migrations run on every start. The disk requires a paid instance. Starter (512 MB) should handle JPEG uploads and PDF export; if HEIC uploads or exports of photo-heavy papers restart the service, move to Standard (2 GB).

## Connect Claude to the Gazette desk

Claude (web, Desktop, mobile, Cowork) can read your papers through a custom connector at `<your app URL>/api/mcp`. It signs in with the editor passphrase over OAuth.

1. Set `MCP_TOKEN_SECRET` (32+ random characters; it signs the connector's codes and tokens) and `PUBLIC_URL` (the app's public address, for example `https://wedding-gazette.onrender.com`) in Render. Without `MCP_TOKEN_SECRET` the connector answers 503 and the rest of the app is unaffected.
2. In Claude, open Customize, Connectors, Add custom connector. Enter the URL `<PUBLIC_URL>/api/mcp`, open Advanced settings, choose **Use your own OAuth client**, and enter the client ID `gazette-desk`.
3. Sign in with the editor passphrase when Claude opens the sign-in page. The sign-in lasts 30 days.

Claude can then read and build papers:

- **Read:** `list_papers`, `get_paper`, `get_content`, `view_photo` (a 320 px thumbnail, or the 1600 px preview, with caption and size).
- **Pages:** `add_page`, `delete_page`, `move_page`, `rename_page`, `apply_layout`.
- **Boxes:** `add_box`, `update_box`, `remove_box`, `place_content`.
- **Content (Claude's own words):** `write_article`, `update_article`, `write_ad`, `write_extra`, `set_crossword_clues`, `update_photo_caption`.
- **In-app AI and print:** `plan_paper`, `auto_fill_page`, `generate_image`, `polish_page` (findings only), `apply_polish`, `export_pdf`.

Page and box changes are saved with the same revision check as the editor: if the paper changed meanwhile, the tool says so and Claude reads it again. Publishing the web edition, deleting a paper, AI Settings and photo upload stay manual in the desk. To cut off all connector access, change `MCP_TOKEN_SECRET`; editor logins are not affected.

## Printing

Upload the exported PDF to a newspaper printer such as Newspaper Club (tabloid format). Page count must be a multiple of 4.

## License and security

MIT. See [LICENSE](LICENSE). The era pictures in `public/eras/` and `design/directions/` are AI generated.

To report a security problem in private, see [SECURITY.md](SECURITY.md).
