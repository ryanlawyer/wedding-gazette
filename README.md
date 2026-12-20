<div align="center">

# Wedding Gazette

**Design a personalized newspaper for a wedding, or for any event.**

Lay out the pages, write the stories with an AI assistant, add photos and a crossword,<br>
then export a press-ready PDF and share a web edition.

[![CI](https://github.com/ryanlawyer/wedding-gazette/actions/workflows/ci.yml/badge.svg)](https://github.com/ryanlawyer/wedding-gazette/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-black.svg)](LICENSE)
![Next.js 15](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-black?logo=typescript)

<br>

<table>
  <tr>
    <td align="center" width="33%"><img src="public/eras/broadsheet-1920.jpg" alt="A front page in the 1920s broadsheet look"></td>
    <td align="center" width="33%"><img src="public/eras/weekly-1950.jpg" alt="A front page in the 1950s weekly look"></td>
    <td align="center" width="33%"><img src="public/eras/tabloid-1970.jpg" alt="A front page in the 1970s tabloid look"></td>
  </tr>
  <tr>
    <td align="center"><sub>1920s broadsheet</sub></td>
    <td align="center"><sub>1950s weekly</sub></td>
    <td align="center"><sub>1970s tabloid</sub></td>
  </tr>
</table>

<sub>Three looks to start from. Every page prints in pure black and white.</sub>

</div>

## Contents

- [Features](#features)
- [Quick start](#quick-start)
- [Tests](#tests)
- [Deploy to Render](#deploy-to-render)
- [Connect Claude to the Gazette desk](#connect-claude-to-the-gazette-desk)
- [Printing](#printing)
- [Built with](#built-with)
- [Contributing](#contributing)
- [License and security](#license-and-security)

## Features

| | |
|---|---|
| **Onboarding** | At `/editor/new` you give facts about the couple, pick a look, and choose a masthead name with AI suggestions. The front page is laid out for you. |
| **Editor** | 11 × 17 in tabloid pages. Drag, resize, rotate, and snap blocks. Undo, redo, and autosave. Page layouts for the front page, society page, classifieds, extras, and puzzles. |
| **Writing assistant** | For each story it interviews you, drafts in newspaper voice, and rewrites: shorter, longer, funnier, more formal, or fit the box. It also writes ads, fills extras (weather, horoscope, schedule, menu), writes crossword clues, and suggests mastheads. |
| **Photos** | Upload JPEG, PNG, WebP, or HEIC. Photos print in black and white (halftone or grayscale) with a resolution check. |
| **Crossword** | Built from your own words. The AI writes the clues. An answer key is optional. |
| **Export** | A PDF at 11.25 × 17.25 in (trim plus 1/8 in bleed) with fonts embedded. Checks run before printing: a multiple of 4 pages, blurry photos, and text that does not fit. |
| **Web edition** | `/read/<slug>` shows the pages and a plain article view for phones. Readers need no login. |
| **Claude connector** | Claude can read and build your papers through a custom connector. See [below](#connect-claude-to-the-gazette-desk). |

## Quick start

You need Node 24 and Docker.

```bash
npm install
cp .env.example .env
```

Edit `.env`:

- Set `EDITOR_PASSPHRASE`. You log in with it.
- Set `SESSION_SECRET` to 32 or more random characters.
- Set `ANTHROPIC_API_KEY` for real writing, or `AI_PROVIDER="fake"` for canned text.
- To add AI connections on the Settings page, also set `SETTINGS_ENCRYPTION_KEY` (32 random bytes, base64). It encrypts the saved provider keys. Generate one with:

  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
  ```

Then start the database and the app:

```bash
npm run db:up
npx prisma migrate dev
npx playwright install chromium
npm run dev
```

Open http://localhost:3000 and log in with the passphrase.

If you run the dev server on another port (`npm run dev -- -p 3109`), set `INTERNAL_URL="http://127.0.0.1:3109"` in `.env` with your port. PDF export and Polish take screenshots of that address.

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

### Local gates

```bash
E2E_PORT=3109 npm run gates
```

This runs lint, typecheck, unit, integration, build, and end-to-end tests in order. It prints one summary line per gate under the commit it ran at. It first stops whatever is listening on `E2E_PORT`, so the end-to-end tests start a fresh dev server.

<details>
<summary>Gotchas</summary>

- `npm install` rewrites `package-lock.json`. Unless you changed dependencies, revert it: `git checkout package-lock.json`.
- The first end-to-end run on a machine needs `npx playwright install chromium`.
- Comment out `INTERNAL_URL` in `.env` before running the gates. The end-to-end tests set it themselves; left in `.env`, it fails a unit test and the PDF export integration test when no dev server is running. Without it, the PDF export integration test is skipped; to run it, start a dev server and follow the comment at the top of `src/mcp/tools/export.integration.test.ts`.
- A dev server you started yourself and left running is reused by the end-to-end tests. If you edit files while it runs, it can serve a mix of old and new code; stop it (or use `npm run gates`, which does) before trusting a result.

</details>

## Deploy to Render

`render.yaml` creates a Postgres database and a Docker web service with a 5 GB disk for photos and PDFs.

1. In the Render dashboard, create a Blueprint from this repo.
2. Set `EDITOR_PASSPHRASE` and `ANTHROPIC_API_KEY`.

Migrations run on every start. The disk requires a paid instance. Starter (512 MB) should handle JPEG uploads and PDF export. If HEIC uploads or exports of photo-heavy papers restart the service, move to Standard (2 GB).

## Connect Claude to the Gazette desk

Claude (web, Desktop, mobile, Cowork) can read your papers through a custom connector at `<your app URL>/api/mcp`. It signs in with the editor passphrase over OAuth.

1. Set `MCP_TOKEN_SECRET` (32+ random characters; it signs the connector's codes and tokens) and `PUBLIC_URL` (the app's public address, for example `https://gazette.example.com`) in Render. Without `MCP_TOKEN_SECRET` the connector answers 503 and the rest of the app is unaffected.
2. In Claude, open Customize, Connectors, Add custom connector. Enter the URL `<PUBLIC_URL>/api/mcp`, open Advanced settings, choose **Use your own OAuth client**, and enter the client ID `gazette-desk`.
3. Sign in with the editor passphrase when Claude opens the sign-in page. The sign-in renews itself while Claude keeps using the connector. Claude asks for the passphrase again after 30 days without use, and at the latest 90 days after the sign-in.

Claude can then read and build papers:

| Group | Tools |
|---|---|
| Read | `list_papers`, `get_paper`, `get_content`, `view_photo` (a 320 px thumbnail, or the 1600 px preview, with caption and size) |
| Pages | `add_page`, `delete_page`, `move_page`, `rename_page`, `apply_layout` |
| Photos | `create_photo_upload` (a one-time link to upload a photo from your computer; needs `PUBLIC_URL`) |
| Boxes | `add_box`, `update_box`, `remove_box`, `place_content` |
| Content (Claude's own words) | `write_article`, `update_article`, `write_ad`, `write_extra`, `set_crossword_clues`, `update_photo_caption` |
| In-app AI and print | `plan_paper`, `auto_fill_page`, `generate_image`, `polish_page` (findings only), `apply_polish`, `export_pdf` |

Page and box changes are saved with the same revision check as the editor: if the paper changed meanwhile, the tool says so and Claude reads it again. Publishing the web edition, deleting a paper and AI Settings stay manual in the desk. To cut off all connector access, change `MCP_TOKEN_SECRET`; editor logins are not affected.

## Printing

Upload the exported PDF to a newspaper printer such as Newspaper Club (tabloid format). The page count must be a multiple of 4.

## Built with

[Next.js 15](https://nextjs.org) and [React 19](https://react.dev), [TypeScript](https://www.typescriptlang.org), [Prisma](https://www.prisma.io) on Postgres, [Tailwind CSS 4](https://tailwindcss.com), [Vitest](https://vitest.dev), and [Playwright](https://playwright.dev).

## Contributing

Issues and pull requests are welcome. This is a one-person project, so an answer can take a few days.

- Open an issue first for anything larger than a small fix.
- Run `E2E_PORT=3109 npm run gates` before you open a pull request (see [Local gates](#local-gates)). CI runs the same checks.
- Read [CODING_STANDARDS.md](CODING_STANDARDS.md) before you write code. Reviews check against it.
- Keep it simple, keep print pure black and white, and keep files under 400 lines. These are the owner's rules in [CLAUDE.md](CLAUDE.md).

## License and security

[MIT](LICENSE). The era pictures in `public/eras/` and `design/directions/` are AI generated.

To report a security problem in private, see [SECURITY.md](SECURITY.md).
