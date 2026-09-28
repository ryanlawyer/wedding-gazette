# Wedding Gazette — design spec

Date: 2026-09-27. Status: approved (brainstorm with Ryan).

## Purpose

An app to lay out and design a personalized newspaper for an event, first for Ryan and Nicole's wedding, built so it is repeatable for future events. Articles, ads, and extras are personalized pieces about family, friends, and events; each follows a common newspaper section template. An AI assistant helps write each section: it interviews the editor with a few targeted questions, drafts in newspaper voice, and rewrites on request. Photos are uploaded and processed for print. Output is a professionally printed newspaper (tabloid, press-ready PDF) plus a web version (flipbook + readable article view).

## Locked decisions

- First user: Ryan (single editor). Contributors deferred; schema leaves room.
- Timeline: under 2 months. v1 is a ruthless MVP.
- Editor: freeform canvas built from DOM blocks, not a pixel canvas. Blocks are absolutely positioned HTML on a page-sized surface in real inches; the browser typesets inside each block (CSS columns, drop caps, justification). Templates are movable starting layouts, not slot constraints.
- One renderer: the same React block renderer serves the editor, the web flipbook, and the press PDF (headless Chromium via Playwright).
- Stack: Next.js 15 App Router + TypeScript, Prisma 6 + Postgres, Tailwind, Anthropic TS SDK (`claude-opus-5`), Playwright (server-side PDF), Sharp, S3-compatible object storage (Cloudflare R2), deploy to Render.
- AI: Claude API, key in `ANTHROPIC_API_KEY`, server-side only, interview → draft per section, structured outputs via Zod schemas.
- Crossword: deterministic local placer from a word list; AI writes clues only.
- Design phase first: Claude Design produces the design system + 5 page-template mockups (HTML/CSS), exported as a skill and ported into React templates.
- Photos: upload originals; auto-process web/preview/print variants; halftone/B&W treatments; DPI warnings.
- Web: flipbook of the print pages + readable article view.

## 1. Architecture

```
app/(editor)/...            editor UI (auth required)
app/read/[slug]             public web flipbook + articles
app/print/[publicationId]   print-only render (internal, used by PDF export)
app/api/...                 route handlers (CRUD, AI, upload, export)
src/domain/                 pure TS: document model, templates, crossword, overflow/DPI math
src/renderer/               React block renderer (shared by editor, read, print)
src/editor/                 canvas, inspector, page rail, undo (client)
src/ai/                     provider interface, Claude provider, section prompts, schemas
src/photos/                 upload, Sharp pipeline, storage adapter
src/export/                 preflight, Playwright PDF
src/data/                   Prisma client + repositories
prisma/                     schema + migrations
prompts/sections/*.md       one voice prompt per section template
design/                     Claude Design exports (HTML/CSS) + BRIEF.md
docs/superpowers/           specs and plans
```

Principles: immutable updates, small files (<400 lines), domain logic pure and unit-tested, I/O at the edges, repository pattern over Prisma.

## 2. Data model

- `Publication`: id, slug, title, mastheadText, pageWidthIn (11), pageHeightIn (17), bleedIn (0.125), safeIn (0.375), theme JSON, brief JSON, timestamps.
- `Page`: id, publicationId, index, background (paper | none).
- `Block`: id, pageId, kind (masthead | headline | story | photo | ad | pullquote | rule | crossword | extra), xIn, yIn, wIn, hIn, rotationDeg, z, locked, style JSON, content JSON (`{type:'placeholder'} | {type:'text', text} | {type:'ref', contentType, contentId}`).
- `Article`: id, publicationId, sectionKind, headline, deck, byline, dateline, body (markdown), pullQuote, status (draft | final), aiTranscript JSON.
- `Ad`: id, publicationId, adKind (display | classified | sponsor), headline, body, imagePhotoId, style JSON.
- `Photo`: id, publicationId, originalKey, mime, widthPx, heightPx, caption, credit, variants JSON, treatment (none | grayscale | halftone).
- `Crossword`: id, publicationId, size, symmetric, seed, words JSON, grid JSON, placements JSON, unplaced JSON.
- `Extra`: id, publicationId, extraKind (weather | horoscope | schedule | menu | masthead-info), data JSON.
- `PublicationSnapshot`: id, publicationId, label, json, pdfKey?, createdAt.
- `Contributor`, `Submission`: present, unused in v1.

Undo/redo is client-side (snapshot stack) plus debounced autosave; server snapshots are explicit and on export.

## 3. Canvas editor

- Page surface at true size (CSS inches → px at 96 dpi × zoom, 25–200%). Bleed and safe-area guides as overlays. Grid snap 1/8 in; alignment guides to other blocks and page center.
- `react-moveable` for drag/resize/rotate/snap; `zustand` store; immutable reducers in `src/domain/doc.ts`.
- Left rail: pages (add/delete/reorder; multiple-of-4 warning), layers for current page.
- Right inspector: per-kind content editor (TipTap for story), style overrides (columns 1–3, drop cap, font size, alignment, rules), numeric position/size.
- Overflow: story block measures `scrollHeight > clientHeight`, shows a badge; "Trim to fit" → AI rewrite to the box's word capacity.
- Keyboard: arrows nudge 1/16 in (shift: 1/4 in); Ctrl+Z/Y; Delete; Ctrl+D.
- v2: multi-select, rulers, story linking across boxes, grouping.

## 4. Templates & design system

- Phase 0 in Claude Design: design system + 5 mockups (front page, features spread, ads & classifieds, extras page, crossword/back page). Export HTML/CSS to `design/` and a skill to `.claude/skills/gazette-design/`.
- `src/domain/templates/*.ts`: template = pre-positioned blocks with placeholder content; `applyTemplate(page, template)` is pure.
- Theme tokens on `Publication.theme` cascade as CSS variables on the page root.

## 5. AI writing assistant (per section)

Invoked from a block, never for the whole paper. Each section template defines fields, a voice prompt, typical length, and default layout blocks.

Catalog (`prompts/sections/`): front-page-lead, human-interest-feature, profile, wedding-announcement, editorial, letters-to-the-editor, fake-display-ad, classifieds, horoscope, weather, schedule-of-events, menu, police-blotter, sports-recap, obituary-of-bachelorhood, advice-column.

Flow: interview (3–6 structured questions from section kind + voice prompt + `Publication.brief` + notes) → draft (`{headline, deck, byline, dateline, body, pullQuote?}`) → rewrites (shorter | longer | funnier | more formal | trim to N words | regenerate headline). All turns stored on `Article.aiTranscript`.

Implementation: `src/ai/provider.ts` interface (`interview`, `draft`, `rewrite`, `writeClues`); `ClaudeProvider` via `@anthropic-ai/sdk`, `claude-opus-5`, adaptive thinking, streaming + `finalMessage()`, `output_config.format` from Zod, `max_tokens` 16000, server-side refusal fallback (`betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`). `FakeProvider` for tests. Static system + section prompt before the cache breakpoint. Errors mapped most-specific-first.

## 6. Photos

Presigned PUT to R2 (local-disk adapter in dev). HEIC converted server-side; Sharp variants: thumb 320px, preview 1600px, print master at export (300 dpi at placed size). Treatments via CSS/SVG filters in the renderer. Effective DPI shown; warn <200, block export <150 (overridable).

## 7. Crossword

`place(words, {size, symmetric, seed})`: backtracking with scoring, seeded RNG (mulberry32), deterministic; seed word placed first; returns `{grid, placements, numbering, unplaced}`. AI `writeClues`. Block renders SVG grid + across/down; optional answer key.

## 8. Export

Print: `/print/[id]` with `@page { size: (w+2b)in (h+2b)in; margin: 0 }`, crop marks optional, fonts embedded; Playwright `page.pdf({preferCSSPageSize: true, printBackground: true})`; stored in R2 on a `PublicationSnapshot`. Preflight (pure): page count % 4, no overflow, DPI floor, safe area, masthead present. Web: `/read/[slug]` flipbook + `/read/[slug]/articles`.

## 9. Auth & contributors

v1: `EDITOR_PASSPHRASE` → signed session cookie (jose HS256, `SESSION_SECRET`); middleware guards editor + API; rate limit on login and AI routes. v2: NextAuth, `Contributor`/`Submission`, `/submit/[token]`.

## 10. Testing

Vitest unit (domain, ai, export ≥80%); integration against docker Postgres; Playwright e2e with `FakeProvider` asserting PDF page count and text.

## 11. v1 cut line

Out (v2): contributors, story linking, multi-select/rulers/grouping, more extras, CMYK conversion.

## 12. Changes made during the build (2026-09-27)

- **Look**: Ryan chose the 1970s picture tabloid as the default; the 1950s weekly and 1920s broadsheet ship as presets chosen per paper (onboarding or the Paper panel). Print is pure black and white. Reference renders: `design/directions/`.
- **Tone**: mixed by section (dignified stories, deadpan comic extras), encoded in `src/ai/sections.ts`.
- **Masthead**: chosen in onboarding (`/editor/new`) with AI suggestions.
- **Storage**: photos and PDFs live on a Render persistent disk (`STORAGE_DIR`), not R2. Fewer credentials; same local-disk code in dev.
- **Section prompts**: TypeScript constants in `src/ai/sections.ts` and `src/ai/prompts.ts` instead of `prompts/sections/*.md`.
- **Crossword**: freeform placer (first word across the middle, others placed where they cross most). No symmetric grid.
- **Preflight** reports problems but never blocks the PDF, so proofs can always be downloaded.
- **Two tabs**: saves carry a revision number; a stale tab gets "Changed in another tab — reload" instead of overwriting.
- **AI without a key**: routes return 503 with a clear message; `AI_PROVIDER="fake"` gives canned text for development and tests.
