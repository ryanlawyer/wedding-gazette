# Wedding Gazette — MVP contracts (Phases 2–7)

> Executor note: Ryan handed off the whole MVP on 2026-09-27. Phases 2–7 are built as one shared **foundation** (inline, TDD) followed by **parallel subsystem builds** in isolated worktrees, then integration. This file is the binding contract every subsystem builds against. Spec: `docs/superpowers/specs/2026-09-27-wedding-gazette-design.md`. Phase 1 plan: `2026-09-27-phase-1-scaffold-canvas.md` (its Global Constraints still apply).

## Decisions from Ryan (2026-09-27)

- Print is **pure black and white**. Photos render as halftone or grayscale; no hue anywhere on the page.
- Tone is **mixed by section**: warm and dignified for front-page leads, features, profiles, announcements; comic and deadpan for ads, classifieds, horoscope, weather, police blotter, sports recap, advice.
- Masthead name is chosen during **new-paper onboarding** with AI suggestions, not hard-coded.
- Era look: undecided between 1920s broadsheet, 1950s small-town weekly, 1970s tabloid. Ryan picked **1970s tabloid as the default**; the 1920s and 1950s looks ship as selectable **theme presets** chosen per paper. Reference renders: `design/directions/<era>/front-page.{html,png}`.

## Global constraints (in addition to Phase 1's)

- Every server route under `/api/publications/[id]/...` must scope reads and writes by `publicationId`; an id from another paper is a 404.
- Public routes live only under `/read/*` and `/api/read/*` and must never return editor-only data (AI transcripts, drafts marked `status: 'draft'` are fine to show only if placed on a page).
- AI calls happen only on the server. Model `claude-opus-5`. Key from `ANTHROPIC_API_KEY`. When the key is missing, AI routes return 503 with "AI writing is not configured" and the rest of the app works.
- Storage keys are server-generated (`<publicationId>/<photoId>/<variant>.<ext>`); never trust a client-supplied path.
- Files ≤ 400 lines, functions ≤ 50 lines, immutable updates, zod at every boundary.

## 1. Content model (`src/domain/content.ts`)

```ts
export const SECTION_KINDS = [
  'front-page-lead', 'human-interest-feature', 'profile', 'wedding-announcement', 'editorial',
  'letters-to-the-editor', 'fake-display-ad', 'classifieds', 'horoscope', 'weather',
  'schedule-of-events', 'menu', 'police-blotter', 'sports-recap', 'obituary-of-bachelorhood', 'advice-column',
] as const
export type SectionKind = (typeof SECTION_KINDS)[number]
export const AD_KINDS = ['display', 'classified', 'sponsor'] as const
export const EXTRA_KINDS = ['weather', 'horoscope', 'schedule', 'menu', 'index'] as const
export const PHOTO_TREATMENTS = ['halftone', 'grayscale', 'none'] as const

export interface TranscriptEntry { role: 'assistant' | 'user'; kind: 'questions' | 'answers' | 'draft' | 'rewrite' | 'notes'; text: string; at: string }
export interface Article { id; publicationId; sectionKind: SectionKind; headline; deck; byline; dateline; body /* markdown-lite: paragraphs split by blank lines */; pullQuote: string | null; status: 'draft' | 'final'; aiTranscript: TranscriptEntry[] }
export interface Ad { id; publicationId; adKind: AdKind; headline; body; imagePhotoId: string | null; style: Record<string, StyleValue> }
export interface Photo { id; publicationId; originalKey; mime; widthPx; heightPx; caption; credit; variants: Partial<Record<'thumb' | 'preview', string>>; treatment: PhotoTreatment }
export interface CrosswordWord { answer: string; hint: string; clue?: string }
export interface Placement { answer: string; row: number; col: number; dir: 'across' | 'down'; number: number }
export interface Crossword { id; publicationId; size; symmetric; seed; words: CrosswordWord[]; grid: (string | null)[][]; placements: Placement[]; unplaced: string[] }
export interface Extra { id; publicationId; extraKind: ExtraKind; data: Record<string, unknown> }
export interface ContentMap { articles: Record<string, Article>; ads: Record<string, Ad>; photos: Record<string, Photo>; crosswords: Record<string, Crossword>; extras: Record<string, Extra> }
export const CONTENT_COLLECTIONS = { article: 'articles', ad: 'ads', photo: 'photos', crossword: 'crosswords', extra: 'extras' } as const
export function emptyContentMap(): ContentMap
export function resolveRef(content: ContentMap, block: Block): Article | Ad | Photo | Crossword | Extra | undefined
```
Zod schemas for each (create and patch variants) live beside the types in `src/domain/contentSchema.ts`.

**Block kind → content** (a block's `content` is `{type:'ref', contentType, contentId}` unless noted):

| block kind | content | renders |
|---|---|---|
| masthead | none (uses `doc.mastheadText`, `doc.brief`) | name, ears, folio line |
| headline | `text` | standalone banner/kicker text |
| story | `ref article` | headline (spans all columns), deck, byline, dateline, body in columns, optional drop cap, jump line |
| pullquote | `ref article` (uses `pullQuote`) or `text` | large quote between rules |
| photo | `ref photo` | treated image, caption, credit |
| ad | `ref ad` | bordered ad in era style |
| extra | `ref extra` | weather box, horoscope list, schedule table, menu card, index box |
| crossword | `ref crossword` | SVG grid + numbered across/down clues |
| rule | none | horizontal or vertical rule (`style.orientation`) |

## 2. Server data (`src/data/contentRepo.ts`)

```ts
listContent(publicationId): Promise<ContentMap>
createContent<T extends ContentType>(publicationId, type: T, input): Promise<ContentOf<T>>
updateContent<T>(publicationId, type: T, id, patch): Promise<ContentOf<T> | null>   // null = not found in this paper
deleteContent(publicationId, type, id): Promise<boolean>
```
Routes (all auth-guarded, envelope `{success,data,error}`):
- `GET  /api/publications/[id]/content` → `ContentMap`
- `POST /api/publications/[id]/content/[type]` (type ∈ article|ad|crossword|extra) → created item (201)
- `PATCH|DELETE /api/publications/[id]/content/[type]/[contentId]`
- Photos: `POST /api/publications/[id]/photos` (multipart `file`, ≤ 25 MB, jpeg/png/webp/heic) → Photo; `GET /api/publications/[id]/photos/[photoId]/[variant]` (thumb|preview|original) streams the file; PATCH/DELETE via the generic content route with type `photo`.
- Public: `GET /api/read/[slug]/photos/[photoId]/[variant]` only for photos of that slug's paper.

## 3. Client state

- `src/editor/store.ts` (layout doc, undo) — unchanged contract.
- `src/editor/contentStore.ts` (zustand): `{ content: ContentMap, status }`, actions `load(publicationId)`, `create(type, input) → item`, `patch(type, id, patch)` (optimistic, debounced 800 ms per item, retries like autosave), `remove(type, id)`, `setAll(content)`. Content edits are not part of layout undo.

## 4. Renderer contract

- `src/renderer/RenderContext.tsx`: `RenderContextValue = { doc: PublicationDoc; content: ContentMap; mode: 'edit' | 'read' | 'print'; photoSrc(photo: Photo, variant: 'thumb' | 'preview' | 'print'): string }`; `RenderProvider`, `useRender()`.
- `src/renderer/blocks/registry.ts`: `BLOCK_RENDERERS: Record<BlockKind, (props: { block: Block }) => ReactElement>`. `BlockBody` looks the kind up; each subsystem owns its file (`blocks/PhotoBlock.tsx`, `blocks/CrosswordBlock.tsx`, ...).
- Blocks read theme only through CSS variables set on `PageSurface` from `doc.theme` (`--gz-font-display`, `--gz-font-body`, `--gz-font-sans`, `--gz-font-masthead`, `--gz-ink`, `--gz-paper`, `--gz-rule`, `--gz-columns-rule`), plus `data-era` on the page root for era-specific CSS in `src/renderer/eras.css`.
- Overflow: `story` blocks set `data-overflow="true"` when `scrollHeight > clientHeight + 1`; the editor shows a badge; preflight reads the same flag in print mode.

## 5. Theme presets (`src/domain/themes.ts`)

`Theme` gains `preset: EraPreset` (`'broadsheet-1920' | 'weekly-1950' | 'tabloid-1970'`), `fontMasthead`, `columnRules: boolean`, `headlineCase: 'upper' | 'title'`, all with schema defaults so existing rows still parse. `THEME_PRESETS: Record<EraPreset, Theme>`, `applyPreset(doc, preset)`. Fonts are self-hosted with `@fontsource/*` packages imported in `src/app/fonts.css` so PDF rendering never depends on the network.

## 6. Templates (`src/domain/templates/`)

`PageTemplate = { id, name, description, era: EraPreset | 'any', blocks: TemplateBlock[] }` where `TemplateBlock = { kind, xIn, yIn, wIn, hIn, style?, seed?: { type: ContentType; sectionKind?: SectionKind; extraKind?: ExtraKind; adKind?: AdKind } | { text: string } }`. `applyTemplate(doc, pageId, template, createContent)` is async only at the editor edge; the pure part `planTemplate(template) → { blocks, contentToCreate }` is unit-tested. v1 templates: front page, features page, ads & classifieds, extras page, crossword back page — one set sized for the 11×17 tabloid.

## 7. AI (`src/ai/`)

- `provider.ts`: `interface WritingProvider { interview(req): Promise<{ questions: string[] }>; draft(req): Promise<DraftResult>; rewrite(req): Promise<DraftResult>; writeClues(req): Promise<{ clues: { answer: string; clue: string }[] }>; suggestMastheads(req): Promise<{ names: string[] }> }`. `DraftResult = { headline, deck, byline, dateline, body, pullQuote: string | null }`.
- `claudeProvider.ts` (Anthropic TS SDK, `claude-opus-5`, adaptive thinking, streaming + `finalMessage()`, structured output via `output_config.format`, refusal handling) and `fakeProvider.ts` (deterministic, used when `AI_PROVIDER=fake` and in tests/e2e).
- `sections.ts` + `prompts/sections/*.md`: per-section voice, tone (`dignified | comic`), target words, interview focus.
- Routes: `POST /api/ai/interview|draft|rewrite|clues|mastheads`, rate-limited (30/min), 503 when unconfigured.
- UI: `src/editor/assistant/AssistantPanel.tsx` in the inspector for story/ad/extra blocks.

## 8. Photos (`src/photos/`)

`storage.ts` (`put(key, buf, mime)`, `get(key)`, `remove(prefix)`; local disk at `STORAGE_DIR` default `./.storage`; S3/R2 adapter when `S3_BUCKET` set), `process.ts` (sharp: rotate by EXIF, thumb 320, preview 1600, grayscale originals kept; HEIC via `heic-convert`), `dpi.ts` (pure: `effectiveDpi(photo, wIn, hIn)`, floor 150 error, 200 warn).

## 9. Crossword (`src/domain/crossword/`)

`place(words, { size, symmetric, seed }) → { grid, placements, unplaced }` deterministic (mulberry32), first word = seed word placed centrally, answers normalized A–Z, max 30 words, sizes 11|13|15.

## 10. Export and reader

- `src/export/preflight.ts` (pure): `preflight(doc, content, measurements) → Finding[]` with `severity: 'error' | 'warning'`; rules: pages % 4, masthead present on page 1, overflowing stories, photos below DPI floor, blocks outside the trim, empty placeholders.
- `/print/[id]` renders every page at true size with bleed (`@page { size: 11.25in 17.25in; margin: 0 }`), `mode='print'`. Auth: session cookie OR a short-lived `?token=` signed with `SESSION_SECRET` (for the Playwright renderer).
- `src/export/pdf.ts`: Playwright chromium → PDF buffer; `POST /api/publications/[id]/export` runs preflight, renders, stores the PDF, records a `PublicationSnapshot`, returns `{ findings, pdfUrl }`.
- `/read/[slug]` public flipbook (spreads, prev/next, keyboard, pinch/zoom on phones) and `/read/[slug]/articles` list of stories as readable text.

## 11. Onboarding

`/editor/new`: title, couple names, wedding date, town, venue, how they met (brief), era preset, masthead (type one or pick from AI suggestions). Creates the paper with the brief and preset, applies the front-page template to page 1.
