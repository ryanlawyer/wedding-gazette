# Wedding Gazette — Phase 1: Scaffold + Canvas Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A running Next.js app where a logged-in editor creates a publication, sees pages at true tabloid size, adds/moves/resizes/rotates blocks on a freeform canvas with snapping and undo, and everything autosaves to Postgres.

**Architecture:** Pure, immutable document model in `src/domain` (types, reducers, zod schema) drives a zustand editor store with undo/redo. A shared React renderer positions blocks in absolute inches scaled to px; `react-moveable` provides drag/resize/rotate/snap and commits to the store on gesture end. A Prisma repository persists the document relationally; a debounced autosave hook PUTs the whole doc. Passphrase auth issues a jose-signed cookie checked in middleware.

**Tech Stack:** Next.js 15 (App Router, `src/` dir), TypeScript 5, Tailwind, zustand, react-moveable, zod, jose, Prisma 6 + Postgres 16 (docker), Vitest + Testing Library + jsdom, Playwright.

**Spec:** `docs/superpowers/specs/2026-09-27-wedding-gazette-design.md` (sections 1, 2, 3, 9, 10 apply to this phase).

## Global Constraints

- Page defaults: `pageWidthIn 11`, `pageHeightIn 17`, `bleedIn 0.125`, `safeIn 0.375`.
- Screen rendering: 96 px per inch × zoom; zoom range 0.25–2.0; grid snap `0.125 in`; nudge `1/16 in`, shift-nudge `0.25 in`; minimum block size `0.25 in`.
- Block kinds (exact strings): `masthead | headline | story | photo | ad | pullquote | rule | crossword | extra`.
- Positions are stored in inches only. Never store px.
- Immutable updates everywhere: reducers return new objects; tests assert the input is unchanged.
- Files under 400 lines; functions under 50 lines.
- API envelope: `{ success: boolean, data?: T, error?: string }`.
- Secrets only via env: `DATABASE_URL`, `EDITOR_PASSPHRASE` (≥8 chars), `SESSION_SECRET` (≥32 chars). Never commit `.env`/`.env.local`.
- Dev DB: docker `postgres:16` on host port `55433` (55432 is used by another project on this machine).
- Commit format: `<type>: <description>` (feat, fix, refactor, docs, test, chore).

## Review Focus

1. A block dragged past the page edge (negative `xIn`, or into the bleed) must round-trip through save/reload unchanged; nothing may clamp it to the page. → Task 2 (`updateBlock` keeps negative x) and Task 2 schema test (negative `xIn` accepted).
2. The same drag at zoom 0.5 and zoom 2.0 must produce the same inches. → Task 7 geometry tests at two zooms.
3. Undo after a save must mark the doc dirty so the undone state is saved too. → Task 3 store test.
4. An edit made while a PUT is in flight must not be marked saved by the older request's success. → Task 9 `save()` stale test.
5. Deleting the current page must select a neighbour and never leave zero pages; five wrong passphrases must lock the IP out with 429. → Task 2/3 page tests; Task 5 rate-limit tests.

---

### Task 1: Scaffold the app, test tooling, and inch/px units

**Files:**
- Create: whole Next.js scaffold (via `create-next-app`), `vitest.config.ts`, `vitest.integration.config.ts`, `vitest.setup.ts`, `src/domain/units.ts`, `src/domain/units.test.ts`, `.env.example`
- Modify: `package.json` (scripts), `.gitignore`

**Interfaces:**
- Produces: `SCREEN_DPI`, `GRID_IN`, `NUDGE_IN`, `NUDGE_BIG_IN`, `MIN_BLOCK_IN`, `ZOOM_MIN`, `ZOOM_MAX`, `inToPx(inches, zoom?)`, `pxToIn(px, zoom?)`, `snapIn(value, gridIn?)`, `roundIn(value)` from `@/domain/units`.

- [ ] **Step 1: Scaffold Next.js into a temp dir and move it in (the folder already holds docs/design/.dashboard, which create-next-app refuses)**

Run (PowerShell, from `C:\VSCodeProjects\wedding-gazette`):
```powershell
npx --yes create-next-app@15 ..\wg-tmp --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes
Remove-Item -Recurse -Force ..\wg-tmp\.git -ErrorAction SilentlyContinue
Get-ChildItem ..\wg-tmp -Force | Move-Item -Destination . -Force
Remove-Item ..\wg-tmp -Recurse -Force
```
Expected: `package.json`, `src/app/`, `next.config.ts`, `tsconfig.json`, `.gitignore` now at repo root.

- [ ] **Step 2: Install dependencies**

```powershell
npm install zustand react-moveable zod jose @prisma/client
npm install -D prisma vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/dom @testing-library/jest-dom @testing-library/user-event @vitest/coverage-v8 @playwright/test
```

- [ ] **Step 3: Add test configs and scripts**

`vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['src/**/*.integration.test.ts', 'node_modules/**'],
    coverage: {
      provider: 'v8',
      include: ['src/domain/**', 'src/editor/**', 'src/auth/**', 'src/renderer/**'],
      exclude: ['**/*.test.*'],
    },
  },
})
```

`vitest.integration.config.ts`:
```ts
import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['src/**/*.integration.test.ts'],
    fileParallelism: false,
  },
})
```

`vitest.setup.ts`:
```ts
import '@testing-library/jest-dom/vitest'
```

Add to `package.json` `"scripts"`:
```json
"test": "vitest run",
"test:watch": "vitest",
"test:coverage": "vitest run --coverage",
"test:integration": "vitest run --config vitest.integration.config.ts",
"test:e2e": "playwright test",
"db:up": "docker compose up -d db",
"db:migrate": "prisma migrate dev",
"db:generate": "prisma generate"
```

Append to `.gitignore`:
```
.dashboard/
.env
.env.local
playwright-report/
test-results/
```

`.env.example`:
```
DATABASE_URL="postgresql://gazette:gazette@localhost:55433/gazette"
EDITOR_PASSPHRASE="change-me-please"
SESSION_SECRET="replace-with-32-plus-random-characters-please"
```

- [ ] **Step 4: Write the failing units test**

`src/domain/units.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { GRID_IN, inToPx, pxToIn, roundIn, SCREEN_DPI, snapIn } from './units'

describe('units', () => {
  it('converts inches to px at 96 dpi and honours zoom', () => {
    expect(inToPx(1)).toBe(96)
    expect(inToPx(2, 0.5)).toBe(96)
    expect(inToPx(1, 2)).toBe(192)
  })
  it('converts px back to inches independent of zoom', () => {
    expect(pxToIn(96)).toBe(1)
    expect(pxToIn(96, 0.5)).toBe(2)
    expect(pxToIn(inToPx(3.375, 1.5), 1.5)).toBeCloseTo(3.375, 6)
  })
  it('snaps to the 1/8 inch grid by default', () => {
    expect(GRID_IN).toBe(0.125)
    expect(snapIn(1.06)).toBe(1)
    expect(snapIn(1.07)).toBe(1.125)
    expect(snapIn(0.3, 0.25)).toBe(0.25)
  })
  it('rounds to thousandths of an inch', () => {
    expect(roundIn(1.23456)).toBe(1.235)
    expect(roundIn(SCREEN_DPI / 96)).toBe(1)
  })
})
```

- [ ] **Step 5: Run it to verify it fails**

Run: `npx vitest run src/domain/units.test.ts`
Expected: FAIL — cannot resolve `./units`.

- [ ] **Step 6: Implement units**

`src/domain/units.ts`:
```ts
export const SCREEN_DPI = 96
export const GRID_IN = 0.125
export const NUDGE_IN = 1 / 16
export const NUDGE_BIG_IN = 0.25
export const MIN_BLOCK_IN = 0.25
export const ZOOM_MIN = 0.25
export const ZOOM_MAX = 2

export function inToPx(inches: number, zoom = 1): number {
  return inches * SCREEN_DPI * zoom
}

export function pxToIn(px: number, zoom = 1): number {
  return px / (SCREEN_DPI * zoom)
}

export function snapIn(value: number, gridIn = GRID_IN): number {
  return Math.round(value / gridIn) * gridIn
}

export function roundIn(value: number): number {
  return Math.round(value * 1000) / 1000
}
```

- [ ] **Step 7: Run tests, lint, and the dev server once**

Run: `npx vitest run` → PASS (4 tests). Run: `npm run lint` → no errors. Run: `npm run build` → succeeds.

- [ ] **Step 8: Commit scaffold + spec + brief**

```powershell
git add -A
git commit -m "chore: scaffold Next.js app, test tooling, and inch/px units"
```

---

### Task 2: Domain document model, reducers, and zod schema

**Files:**
- Create: `src/domain/types.ts`, `src/domain/ids.ts`, `src/domain/doc.ts`, `src/domain/doc.test.ts`, `src/domain/schema.ts`, `src/domain/schema.test.ts`, `src/domain/slug.ts`, `src/domain/slug.test.ts`

**Interfaces:**
- Produces:
  - types `BlockKind`, `ContentType`, `BlockContent`, `Block`, `Page`, `Theme`, `PublicationDoc`; consts `BLOCK_KINDS`, `CONTENT_TYPES`, `DEFAULT_THEME`
  - `IdFn = () => string`, `defaultId: IdFn`
  - `createDoc(input: { id?: string; slug: string; title: string; mastheadText?: string; pageCount?: number }, id?: IdFn): PublicationDoc`
  - `addPage(doc, id?): PublicationDoc`, `removePage(doc, pageId): PublicationDoc`, `movePage(doc, pageId, toIndex): PublicationDoc`
  - `newBlock(kind: BlockKind, partial?: Partial<Omit<Block,'id'|'kind'>>, id?: IdFn): Block`
  - `addBlock(doc, pageId, block): PublicationDoc`, `updateBlock(doc, blockId, patch: Partial<Omit<Block,'id'>>): PublicationDoc`, `removeBlock(doc, blockId)`, `duplicateBlock(doc, blockId, id?)`, `reorderBlockZ(doc, blockId, 'forward'|'backward'|'front'|'back')`, `findBlock(doc, blockId): { page: Page; block: Block } | undefined`
  - `docSchema`, `blockSchema`, `pageSchema` (zod) and `slugify(title, suffix?)`.

- [ ] **Step 1: Write types and id helper (no test; pure declarations)**

`src/domain/types.ts`:
```ts
export const BLOCK_KINDS = [
  'masthead', 'headline', 'story', 'photo', 'ad', 'pullquote', 'rule', 'crossword', 'extra',
] as const
export type BlockKind = (typeof BLOCK_KINDS)[number]

export const CONTENT_TYPES = ['article', 'ad', 'photo', 'crossword', 'extra'] as const
export type ContentType = (typeof CONTENT_TYPES)[number]

export type BlockContent =
  | { type: 'placeholder' }
  | { type: 'text'; text: string }
  | { type: 'ref'; contentType: ContentType; contentId: string }

export type StyleValue = string | number | boolean

export interface Block {
  id: string
  kind: BlockKind
  xIn: number
  yIn: number
  wIn: number
  hIn: number
  rotationDeg: number
  z: number
  locked: boolean
  style: Record<string, StyleValue>
  content: BlockContent
}

export type PageBackground = 'paper' | 'none'

export interface Page {
  id: string
  index: number
  background: PageBackground
  blocks: Block[]
}

export interface Theme {
  fontDisplay: string
  fontBody: string
  fontSans: string
  ink: string
  paper: string
  ruleWeightPt: number
}

export interface PublicationDoc {
  id: string
  slug: string
  title: string
  mastheadText: string
  pageWidthIn: number
  pageHeightIn: number
  bleedIn: number
  safeIn: number
  theme: Theme
  brief: Record<string, string>
  pages: Page[]
}
```

`src/domain/ids.ts`:
```ts
export type IdFn = () => string

export const defaultId: IdFn = () => {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  return `id-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
}

export function sequentialIds(prefix = 'id'): IdFn {
  let n = 0
  return () => `${prefix}-${++n}`
}
```

- [ ] **Step 2: Write the failing doc reducer tests**

`src/domain/doc.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { sequentialIds } from './ids'
import {
  addBlock, addPage, createDoc, duplicateBlock, findBlock, movePage, newBlock,
  removeBlock, removePage, reorderBlockZ, updateBlock,
} from './doc'
import { MIN_BLOCK_IN } from './units'

const make = () => createDoc({ slug: 'test-paper', title: 'Test Paper' }, sequentialIds())

describe('createDoc', () => {
  it('creates a tabloid with 4 pages and default theme', () => {
    const doc = make()
    expect(doc.pageWidthIn).toBe(11)
    expect(doc.pageHeightIn).toBe(17)
    expect(doc.bleedIn).toBe(0.125)
    expect(doc.safeIn).toBe(0.375)
    expect(doc.pages).toHaveLength(4)
    expect(doc.pages.map((p) => p.index)).toEqual([0, 1, 2, 3])
    expect(doc.theme.fontBody).toBeTruthy()
  })
})

describe('pages', () => {
  it('addPage appends with the next index and does not mutate', () => {
    const doc = make()
    const next = addPage(doc, sequentialIds('p'))
    expect(doc.pages).toHaveLength(4)
    expect(next.pages).toHaveLength(5)
    expect(next.pages[4].index).toBe(4)
    expect(next.pages[4].id).toBe('p-1')
  })
  it('removePage renumbers and refuses to remove the last page', () => {
    const doc = make()
    const next = removePage(doc, doc.pages[1].id)
    expect(next.pages.map((p) => p.index)).toEqual([0, 1, 2])
    let one = doc
    for (const p of doc.pages.slice(1)) one = removePage(one, p.id)
    expect(one.pages).toHaveLength(1)
    expect(removePage(one, one.pages[0].id)).toBe(one)
  })
  it('movePage moves and renumbers', () => {
    const doc = make()
    const first = doc.pages[0].id
    const next = movePage(doc, first, 2)
    expect(next.pages.map((p) => p.id)[2]).toBe(first)
    expect(next.pages.map((p) => p.index)).toEqual([0, 1, 2, 3])
  })
})

describe('blocks', () => {
  it('newBlock has sane defaults', () => {
    const b = newBlock('headline', {}, sequentialIds('b'))
    expect(b).toMatchObject({ id: 'b-1', kind: 'headline', xIn: 1, yIn: 1, wIn: 3, hIn: 1, rotationDeg: 0, locked: false })
    expect(b.content).toEqual({ type: 'placeholder' })
  })
  it('addBlock assigns the top z and does not mutate', () => {
    const doc = make()
    const pageId = doc.pages[0].id
    const a = addBlock(doc, pageId, newBlock('story', {}, sequentialIds('a')))
    const b = addBlock(a, pageId, newBlock('photo', {}, sequentialIds('b')))
    expect(doc.pages[0].blocks).toHaveLength(0)
    expect(b.pages[0].blocks.map((x) => x.z)).toEqual([1, 2])
  })
  it('updateBlock applies a patch, clamps min size, and allows negative positions', () => {
    const doc = addBlock(make(), 'id-1', newBlock('ad', {}, sequentialIds('b')))
    const next = updateBlock(doc, 'b-1', { xIn: -0.5, wIn: 0.01, hIn: 0.01 })
    const { block } = findBlock(next, 'b-1')!
    expect(block.xIn).toBe(-0.5)
    expect(block.wIn).toBe(MIN_BLOCK_IN)
    expect(block.hIn).toBe(MIN_BLOCK_IN)
    expect(findBlock(doc, 'b-1')!.block.xIn).toBe(1)
  })
  it('updateBlock on unknown id returns the same doc', () => {
    const doc = make()
    expect(updateBlock(doc, 'nope', { xIn: 2 })).toBe(doc)
  })
  it('removeBlock removes', () => {
    const doc = addBlock(make(), 'id-1', newBlock('ad', {}, sequentialIds('b')))
    expect(removeBlock(doc, 'b-1').pages[0].blocks).toHaveLength(0)
  })
  it('duplicateBlock offsets by 1/4 inch and goes on top', () => {
    const doc = addBlock(make(), 'id-1', newBlock('ad', { xIn: 2, yIn: 3 }, sequentialIds('b')))
    const next = duplicateBlock(doc, 'b-1', sequentialIds('c'))
    const copy = findBlock(next, 'c-1')!.block
    expect(copy).toMatchObject({ xIn: 2.25, yIn: 3.25, z: 2, kind: 'ad' })
  })
  it('reorderBlockZ moves forward/backward/front/back', () => {
    let doc = make()
    for (const k of ['a', 'b', 'c']) doc = addBlock(doc, 'id-1', newBlock('ad', {}, sequentialIds(k)))
    const order = (d: typeof doc) => [...d.pages[0].blocks].sort((x, y) => x.z - y.z).map((b) => b.id)
    expect(order(reorderBlockZ(doc, 'a-1', 'forward'))).toEqual(['b-1', 'a-1', 'c-1'])
    expect(order(reorderBlockZ(doc, 'c-1', 'backward'))).toEqual(['a-1', 'c-1', 'b-1'])
    expect(order(reorderBlockZ(doc, 'a-1', 'front'))).toEqual(['b-1', 'c-1', 'a-1'])
    expect(order(reorderBlockZ(doc, 'c-1', 'back'))).toEqual(['c-1', 'a-1', 'b-1'])
  })
})
```

- [ ] **Step 3: Run to verify it fails**

Run: `npx vitest run src/domain/doc.test.ts`
Expected: FAIL — cannot resolve `./doc`.

- [ ] **Step 4: Implement the reducers**

`src/domain/doc.ts`:
```ts
import { defaultId, type IdFn } from './ids'
import type { Block, BlockKind, Page, PublicationDoc, Theme } from './types'
import { MIN_BLOCK_IN, roundIn } from './units'

export const DEFAULT_THEME: Theme = {
  fontDisplay: 'Playfair Display',
  fontBody: 'Libre Baskerville',
  fontSans: 'IBM Plex Sans Condensed',
  ink: '#1a1a1a',
  paper: '#f4efe4',
  ruleWeightPt: 0.75,
}

export interface CreateDocInput {
  id?: string
  slug: string
  title: string
  mastheadText?: string
  pageCount?: number
}

export function createDoc(input: CreateDocInput, id: IdFn = defaultId): PublicationDoc {
  const pageCount = input.pageCount ?? 4
  const pages: Page[] = Array.from({ length: pageCount }, (_, index) => ({
    id: id(), index, background: 'paper', blocks: [],
  }))
  return {
    id: input.id ?? id(),
    slug: input.slug,
    title: input.title,
    mastheadText: input.mastheadText ?? input.title,
    pageWidthIn: 11,
    pageHeightIn: 17,
    bleedIn: 0.125,
    safeIn: 0.375,
    theme: { ...DEFAULT_THEME },
    brief: {},
    pages,
  }
}

const renumber = (pages: Page[]): Page[] => pages.map((p, index) => (p.index === index ? p : { ...p, index }))

export function addPage(doc: PublicationDoc, id: IdFn = defaultId): PublicationDoc {
  const page: Page = { id: id(), index: doc.pages.length, background: 'paper', blocks: [] }
  return { ...doc, pages: [...doc.pages, page] }
}

export function removePage(doc: PublicationDoc, pageId: string): PublicationDoc {
  if (doc.pages.length <= 1) return doc
  const pages = doc.pages.filter((p) => p.id !== pageId)
  if (pages.length === doc.pages.length) return doc
  return { ...doc, pages: renumber(pages) }
}

export function movePage(doc: PublicationDoc, pageId: string, toIndex: number): PublicationDoc {
  const from = doc.pages.findIndex((p) => p.id === pageId)
  if (from < 0) return doc
  const clamped = Math.max(0, Math.min(doc.pages.length - 1, toIndex))
  if (clamped === from) return doc
  const pages = [...doc.pages]
  const [page] = pages.splice(from, 1)
  pages.splice(clamped, 0, page)
  return { ...doc, pages: renumber(pages) }
}

export function newBlock(kind: BlockKind, partial: Partial<Omit<Block, 'id' | 'kind'>> = {}, id: IdFn = defaultId): Block {
  return {
    id: id(), kind, xIn: 1, yIn: 1, wIn: 3, hIn: 1, rotationDeg: 0, z: 0, locked: false,
    style: {}, content: { type: 'placeholder' }, ...partial,
  }
}

const mapPage = (doc: PublicationDoc, pageId: string, fn: (p: Page) => Page): PublicationDoc => {
  const pages = doc.pages.map((p) => (p.id === pageId ? fn(p) : p))
  return pages.every((p, i) => p === doc.pages[i]) ? doc : { ...doc, pages }
}

export function findBlock(doc: PublicationDoc, blockId: string): { page: Page; block: Block } | undefined {
  for (const page of doc.pages) {
    const block = page.blocks.find((b) => b.id === blockId)
    if (block) return { page, block }
  }
  return undefined
}

const topZ = (page: Page): number => page.blocks.reduce((m, b) => Math.max(m, b.z), 0)

export function addBlock(doc: PublicationDoc, pageId: string, block: Block): PublicationDoc {
  return mapPage(doc, pageId, (p) => ({ ...p, blocks: [...p.blocks, { ...block, z: topZ(p) + 1 }] }))
}

const clampSize = (b: Block): Block => ({
  ...b,
  wIn: roundIn(Math.max(MIN_BLOCK_IN, b.wIn)),
  hIn: roundIn(Math.max(MIN_BLOCK_IN, b.hIn)),
  xIn: roundIn(b.xIn),
  yIn: roundIn(b.yIn),
})

export function updateBlock(doc: PublicationDoc, blockId: string, patch: Partial<Omit<Block, 'id'>>): PublicationDoc {
  const found = findBlock(doc, blockId)
  if (!found) return doc
  return mapPage(doc, found.page.id, (p) => ({
    ...p,
    blocks: p.blocks.map((b) => (b.id === blockId ? clampSize({ ...b, ...patch, id: b.id }) : b)),
  }))
}

export function removeBlock(doc: PublicationDoc, blockId: string): PublicationDoc {
  const found = findBlock(doc, blockId)
  if (!found) return doc
  return mapPage(doc, found.page.id, (p) => ({ ...p, blocks: p.blocks.filter((b) => b.id !== blockId) }))
}

export function duplicateBlock(doc: PublicationDoc, blockId: string, id: IdFn = defaultId): PublicationDoc {
  const found = findBlock(doc, blockId)
  if (!found) return doc
  const copy: Block = { ...found.block, id: id(), xIn: found.block.xIn + 0.25, yIn: found.block.yIn + 0.25 }
  return addBlock(doc, found.page.id, copy)
}

export type ZDirection = 'forward' | 'backward' | 'front' | 'back'

export function reorderBlockZ(doc: PublicationDoc, blockId: string, direction: ZDirection): PublicationDoc {
  const found = findBlock(doc, blockId)
  if (!found) return doc
  const sorted = [...found.page.blocks].sort((a, b) => a.z - b.z)
  const i = sorted.findIndex((b) => b.id === blockId)
  const target = direction === 'forward' ? i + 1 : direction === 'backward' ? i - 1 : direction === 'front' ? sorted.length - 1 : 0
  const j = Math.max(0, Math.min(sorted.length - 1, target))
  if (i === j) return doc
  const [b] = sorted.splice(i, 1)
  sorted.splice(j, 0, b)
  const zById = new Map(sorted.map((blk, idx) => [blk.id, idx + 1]))
  return mapPage(doc, found.page.id, (p) => ({ ...p, blocks: p.blocks.map((blk) => ({ ...blk, z: zById.get(blk.id) ?? blk.z })) }))
}
```

- [ ] **Step 5: Run to verify it passes**

Run: `npx vitest run src/domain/doc.test.ts` → PASS (11 tests).

- [ ] **Step 6: Write the failing schema + slug tests**

`src/domain/schema.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { createDoc, addBlock, newBlock } from './doc'
import { sequentialIds } from './ids'
import { docSchema } from './schema'

describe('docSchema', () => {
  it('accepts a freshly created doc with a block off the page edge', () => {
    let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    doc = addBlock(doc, doc.pages[0].id, newBlock('story', { xIn: -0.5, content: { type: 'text', text: 'hi' } }, sequentialIds('b')))
    expect(docSchema.safeParse(doc).success).toBe(true)
  })
  it('rejects unknown block kinds and non-positive sizes', () => {
    const doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    const bad = { ...doc, pages: [{ ...doc.pages[0], blocks: [{ ...newBlock('ad', {}, sequentialIds()), kind: 'banner' }] }] }
    expect(docSchema.safeParse(bad).success).toBe(false)
    const tiny = addBlock(doc, doc.pages[0].id, { ...newBlock('ad', {}, sequentialIds()), wIn: 0 })
    expect(docSchema.safeParse(tiny).success).toBe(false)
  })
})
```

`src/domain/slug.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { slugify } from './slug'

describe('slugify', () => {
  it('lowercases, strips punctuation, hyphenates, and appends a suffix', () => {
    expect(slugify("Ryan & Nicole's Gazette!", 'abc123')).toBe('ryan-nicoles-gazette-abc123')
  })
  it('falls back to "paper" for empty titles', () => {
    expect(slugify('   ', 'x')).toBe('paper-x')
  })
  it('generates a 6-char suffix when none is given', () => {
    expect(slugify('Hello')).toMatch(/^hello-[a-z0-9]{6}$/)
  })
})
```

- [ ] **Step 7: Run to verify they fail**

Run: `npx vitest run src/domain/schema.test.ts src/domain/slug.test.ts` → FAIL (modules missing).

- [ ] **Step 8: Implement schema and slug**

`src/domain/schema.ts`:
```ts
import { z } from 'zod'
import { BLOCK_KINDS, CONTENT_TYPES } from './types'
import { MIN_BLOCK_IN } from './units'

const styleValue = z.union([z.string(), z.number(), z.boolean()])

export const blockContentSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('placeholder') }),
  z.object({ type: z.literal('text'), text: z.string() }),
  z.object({ type: z.literal('ref'), contentType: z.enum(CONTENT_TYPES), contentId: z.string().min(1) }),
])

export const blockSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(BLOCK_KINDS),
  xIn: z.number().finite(),
  yIn: z.number().finite(),
  wIn: z.number().min(MIN_BLOCK_IN),
  hIn: z.number().min(MIN_BLOCK_IN),
  rotationDeg: z.number().finite(),
  z: z.number().int(),
  locked: z.boolean(),
  style: z.record(z.string(), styleValue),
  content: blockContentSchema,
})

export const pageSchema = z.object({
  id: z.string().min(1),
  index: z.number().int().min(0),
  background: z.enum(['paper', 'none']),
  blocks: z.array(blockSchema),
})

export const themeSchema = z.object({
  fontDisplay: z.string(),
  fontBody: z.string(),
  fontSans: z.string(),
  ink: z.string(),
  paper: z.string(),
  ruleWeightPt: z.number().positive(),
})

export const docSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  mastheadText: z.string(),
  pageWidthIn: z.number().positive(),
  pageHeightIn: z.number().positive(),
  bleedIn: z.number().min(0),
  safeIn: z.number().min(0),
  theme: themeSchema,
  brief: z.record(z.string(), z.string()),
  pages: z.array(pageSchema).min(1),
})
```

`src/domain/slug.ts`:
```ts
const randomSuffix = (): string => Math.random().toString(36).slice(2, 8).padEnd(6, '0')

export function slugify(title: string, suffix: string = randomSuffix()): string {
  const base = title
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${base || 'paper'}-${suffix}`
}
```

- [ ] **Step 9: Run all domain tests**

Run: `npx vitest run src/domain` → PASS.

- [ ] **Step 10: Commit**

```powershell
git add src/domain
git commit -m "feat: immutable publication document model, reducers, schema, slug"
```

---

### Task 3: Editor store with undo/redo (zustand)

**Files:**
- Create: `src/editor/store.ts`, `src/editor/store.test.ts`

**Interfaces:**
- Produces: `useEditorStore` (zustand hook + `getState()`), `HISTORY_LIMIT = 100`, state `{ doc, currentPageId, selectedBlockId, zoom, past, future, dirty, saveState }`, actions `load(doc)`, `apply(fn)`, `undo()`, `redo()`, `select(id|null)`, `setCurrentPage(id)`, `setZoom(z)`, `markSaving()`, `markSaved()`, `markError()`, `canUndo()`, `canRedo()`.

- [ ] **Step 1: Write the failing store tests**

`src/editor/store.test.ts`:
```ts
import { beforeEach, describe, expect, it } from 'vitest'
import { addBlock, createDoc, newBlock, removeBlock, removePage } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { HISTORY_LIMIT, useEditorStore } from './store'

const fresh = () => createDoc({ slug: 's', title: 'T' }, sequentialIds())

beforeEach(() => {
  useEditorStore.getState().load(fresh())
})

describe('editor store', () => {
  it('load sets doc, first page, clean state', () => {
    const s = useEditorStore.getState()
    expect(s.doc?.id).toBe('id-5')
    expect(s.currentPageId).toBe('id-1')
    expect(s.dirty).toBe(false)
    expect(s.past).toEqual([])
  })
  it('apply pushes history, marks dirty, and ignores no-op reducers', () => {
    const s = useEditorStore.getState()
    s.apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds('b'))))
    expect(useEditorStore.getState().dirty).toBe(true)
    expect(useEditorStore.getState().past).toHaveLength(1)
    s.apply((d) => d)
    expect(useEditorStore.getState().past).toHaveLength(1)
  })
  it('undo/redo round-trip and undo after save re-dirties', () => {
    const s = useEditorStore.getState()
    s.apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds('b'))))
    s.markSaved()
    expect(useEditorStore.getState().dirty).toBe(false)
    s.undo()
    expect(useEditorStore.getState().doc?.pages[0].blocks).toHaveLength(0)
    expect(useEditorStore.getState().dirty).toBe(true)
    expect(useEditorStore.getState().canRedo()).toBe(true)
    s.redo()
    expect(useEditorStore.getState().doc?.pages[0].blocks).toHaveLength(1)
    expect(useEditorStore.getState().canRedo()).toBe(false)
  })
  it('caps history at HISTORY_LIMIT', () => {
    const s = useEditorStore.getState()
    for (let i = 0; i < HISTORY_LIMIT + 10; i++) s.apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds(`b${i}`))))
    expect(useEditorStore.getState().past).toHaveLength(HISTORY_LIMIT)
  })
  it('clears selection when the selected block is removed', () => {
    const s = useEditorStore.getState()
    s.apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds('b'))))
    s.select('b-1')
    expect(useEditorStore.getState().selectedBlockId).toBe('b-1')
    s.apply((d) => removeBlock(d, 'b-1'))
    expect(useEditorStore.getState().selectedBlockId).toBeNull()
  })
  it('falls back to a neighbouring page when the current page is removed', () => {
    const s = useEditorStore.getState()
    s.setCurrentPage('id-3')
    s.apply((d) => removePage(d, 'id-3'))
    expect(useEditorStore.getState().currentPageId).toBe('id-4')
    s.setCurrentPage('id-4')
    s.apply((d) => removePage(d, 'id-4'))
    expect(useEditorStore.getState().currentPageId).toBe('id-2')
  })
  it('clamps zoom to the allowed range', () => {
    const s = useEditorStore.getState()
    s.setZoom(10)
    expect(useEditorStore.getState().zoom).toBe(2)
    s.setZoom(0.01)
    expect(useEditorStore.getState().zoom).toBe(0.25)
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/editor/store.test.ts` → FAIL (module missing).

- [ ] **Step 3: Implement the store**

`src/editor/store.ts`:
```ts
import { create } from 'zustand'
import type { PublicationDoc } from '@/domain/types'
import { ZOOM_MAX, ZOOM_MIN } from '@/domain/units'

export const HISTORY_LIMIT = 100

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export interface EditorState {
  doc: PublicationDoc | null
  currentPageId: string | null
  selectedBlockId: string | null
  zoom: number
  past: PublicationDoc[]
  future: PublicationDoc[]
  dirty: boolean
  saveState: SaveState
  load: (doc: PublicationDoc) => void
  apply: (fn: (doc: PublicationDoc) => PublicationDoc) => void
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
  select: (blockId: string | null) => void
  setCurrentPage: (pageId: string) => void
  setZoom: (zoom: number) => void
  markSaving: () => void
  markSaved: () => void
  markError: () => void
  markIdle: () => void
}

const blockExists = (doc: PublicationDoc, id: string | null): boolean =>
  id !== null && doc.pages.some((p) => p.blocks.some((b) => b.id === id))

const resolvePage = (prev: PublicationDoc | null, next: PublicationDoc, currentId: string | null): string | null => {
  if (currentId && next.pages.some((p) => p.id === currentId)) return currentId
  const prevIndex = prev?.pages.findIndex((p) => p.id === currentId) ?? -1
  const idx = Math.min(Math.max(prevIndex, 0), next.pages.length - 1)
  return next.pages[idx]?.id ?? null
}

export const useEditorStore = create<EditorState>()((set, get) => ({
  doc: null,
  currentPageId: null,
  selectedBlockId: null,
  zoom: 0.5,
  past: [],
  future: [],
  dirty: false,
  saveState: 'idle',

  load: (doc) => set({ doc, currentPageId: doc.pages[0]?.id ?? null, selectedBlockId: null, past: [], future: [], dirty: false, saveState: 'idle' }),

  apply: (fn) => {
    const { doc, past, currentPageId, selectedBlockId } = get()
    if (!doc) return
    const next = fn(doc)
    if (next === doc) return
    set({
      doc: next,
      past: [...past.slice(-(HISTORY_LIMIT - 1)), doc],
      future: [],
      dirty: true,
      currentPageId: resolvePage(doc, next, currentPageId),
      selectedBlockId: blockExists(next, selectedBlockId) ? selectedBlockId : null,
    })
  },

  undo: () => {
    const { doc, past, future, currentPageId, selectedBlockId } = get()
    if (!doc || past.length === 0) return
    const prev = past[past.length - 1]
    set({
      doc: prev, past: past.slice(0, -1), future: [doc, ...future], dirty: true,
      currentPageId: resolvePage(doc, prev, currentPageId),
      selectedBlockId: blockExists(prev, selectedBlockId) ? selectedBlockId : null,
    })
  },

  redo: () => {
    const { doc, past, future, currentPageId, selectedBlockId } = get()
    if (!doc || future.length === 0) return
    const [next, ...rest] = future
    set({
      doc: next, past: [...past, doc], future: rest, dirty: true,
      currentPageId: resolvePage(doc, next, currentPageId),
      selectedBlockId: blockExists(next, selectedBlockId) ? selectedBlockId : null,
    })
  },

  canUndo: () => get().past.length > 0,
  canRedo: () => get().future.length > 0,
  select: (blockId) => set({ selectedBlockId: blockId }),
  setCurrentPage: (pageId) => set({ currentPageId: pageId, selectedBlockId: null }),
  setZoom: (zoom) => set({ zoom: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom)) }),
  markSaving: () => set({ saveState: 'saving' }),
  markSaved: () => set({ saveState: 'saved', dirty: false }),
  markError: () => set({ saveState: 'error' }),
  markIdle: () => set({ saveState: 'idle' }),
}))
```

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run src/editor/store.test.ts` → PASS (7 tests).

- [ ] **Step 5: Commit**

```powershell
git add src/editor/store.ts src/editor/store.test.ts
git commit -m "feat: editor store with undo/redo, selection, zoom, save state"
```

---

### Task 4: Prisma schema, dev database, and publication repository

**Files:**
- Create: `docker-compose.yml`, `prisma/schema.prisma`, `src/data/prisma.ts`, `src/data/docMapper.ts`, `src/data/docMapper.test.ts`, `src/data/publicationRepo.ts`, `src/data/publicationRepo.integration.test.ts`
- Modify: `package.json` (prisma postinstall)

**Interfaces:**
- Produces: `prisma` client singleton; `toDoc(row: PublicationRow): PublicationDoc` where `PublicationRow = Publication & { pages: (Page & { blocks: Block[] })[] }` (Prisma types); repo `createPublication({ title }): Promise<PublicationDoc>`, `getDoc(id): Promise<PublicationDoc | null>`, `listPublications(): Promise<{ id; slug; title; updatedAt: Date }[]>`, `saveDoc(doc): Promise<void>`.

- [ ] **Step 1: Dev database and Prisma schema**

`docker-compose.yml`:
```yaml
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_USER: gazette
      POSTGRES_PASSWORD: gazette
      POSTGRES_DB: gazette
    ports:
      - "55433:5432"
    volumes:
      - gazette-db:/var/lib/postgresql/data
volumes:
  gazette-db:
```

`prisma/schema.prisma`:
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Publication {
  id           String   @id @default(cuid())
  slug         String   @unique
  title        String
  mastheadText String   @default("")
  pageWidthIn  Float    @default(11)
  pageHeightIn Float    @default(17)
  bleedIn      Float    @default(0.125)
  safeIn       Float    @default(0.375)
  theme        Json
  brief        Json     @default("{}")
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  pages       Page[]
  articles    Article[]
  ads         Ad[]
  photos      Photo[]
  crosswords  Crossword[]
  extras      Extra[]
  snapshots   PublicationSnapshot[]
  submissions Submission[]
}

model Page {
  id            String      @id
  publicationId String
  publication   Publication @relation(fields: [publicationId], references: [id], onDelete: Cascade)
  index         Int
  background    String      @default("paper")
  blocks        Block[]

  @@index([publicationId, index])
}

model Block {
  id          String  @id
  pageId      String
  page        Page    @relation(fields: [pageId], references: [id], onDelete: Cascade)
  kind        String
  xIn         Float
  yIn         Float
  wIn         Float
  hIn         Float
  rotationDeg Float   @default(0)
  z           Int
  locked      Boolean @default(false)
  style       Json    @default("{}")
  content     Json

  @@index([pageId])
}

model Article {
  id            String      @id @default(cuid())
  publicationId String
  publication   Publication @relation(fields: [publicationId], references: [id], onDelete: Cascade)
  sectionKind   String
  headline      String      @default("")
  deck          String      @default("")
  byline        String      @default("")
  dateline      String      @default("")
  body          String      @default("")
  pullQuote     String?
  status        String      @default("draft")
  aiTranscript  Json        @default("[]")
  createdAt     DateTime    @default(now())
  updatedAt     DateTime    @updatedAt
}

model Ad {
  id            String      @id @default(cuid())
  publicationId String
  publication   Publication @relation(fields: [publicationId], references: [id], onDelete: Cascade)
  adKind        String
  headline      String      @default("")
  body          String      @default("")
  imagePhotoId  String?
  style         Json        @default("{}")
}

model Photo {
  id            String      @id @default(cuid())
  publicationId String
  publication   Publication @relation(fields: [publicationId], references: [id], onDelete: Cascade)
  originalKey   String
  mime          String
  widthPx       Int
  heightPx      Int
  caption       String      @default("")
  credit        String      @default("")
  variants      Json        @default("{}")
  treatment     String      @default("none")
  createdAt     DateTime    @default(now())
}

model Crossword {
  id            String      @id @default(cuid())
  publicationId String
  publication   Publication @relation(fields: [publicationId], references: [id], onDelete: Cascade)
  size          Int         @default(13)
  symmetric     Boolean     @default(true)
  seed          Int         @default(1)
  words         Json        @default("[]")
  grid          Json        @default("[]")
  placements    Json        @default("[]")
  unplaced      Json        @default("[]")
}

model Extra {
  id            String      @id @default(cuid())
  publicationId String
  publication   Publication @relation(fields: [publicationId], references: [id], onDelete: Cascade)
  extraKind     String
  data          Json        @default("{}")
}

model PublicationSnapshot {
  id            String      @id @default(cuid())
  publicationId String
  publication   Publication @relation(fields: [publicationId], references: [id], onDelete: Cascade)
  label         String
  json          Json
  pdfKey        String?
  createdAt     DateTime    @default(now())
}

model Contributor {
  id          String       @id @default(cuid())
  name        String
  email       String       @unique
  createdAt   DateTime     @default(now())
  submissions Submission[]
}

model Submission {
  id            String      @id @default(cuid())
  publicationId String
  publication   Publication @relation(fields: [publicationId], references: [id], onDelete: Cascade)
  contributorId String
  contributor   Contributor @relation(fields: [contributorId], references: [id], onDelete: Cascade)
  kind          String
  payload       Json
  status        String      @default("pending")
  createdAt     DateTime    @default(now())
}
```

Add `"postinstall": "prisma generate"` to `package.json` scripts. Create `.env` from `.env.example` (dev only, gitignored).

Run:
```powershell
npm run db:up
npx prisma migrate dev --name init
```
Expected: migration created under `prisma/migrations/`, client generated.

- [ ] **Step 2: Prisma singleton**

`src/data/prisma.ts`:
```ts
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma: PrismaClient = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
```

- [ ] **Step 3: Write the failing mapper test**

`src/data/docMapper.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { toDoc, type PublicationRow } from './docMapper'

const row: PublicationRow = {
  id: 'pub1', slug: 'pub-1', title: 'Pub', mastheadText: 'The Pub',
  pageWidthIn: 11, pageHeightIn: 17, bleedIn: 0.125, safeIn: 0.375,
  theme: { fontDisplay: 'A', fontBody: 'B', fontSans: 'C', ink: '#000', paper: '#fff', ruleWeightPt: 1 },
  brief: { names: 'R & N' },
  createdAt: new Date(), updatedAt: new Date(),
  pages: [
    { id: 'p2', publicationId: 'pub1', index: 1, background: 'paper', blocks: [] },
    { id: 'p1', publicationId: 'pub1', index: 0, background: 'none', blocks: [
      { id: 'b1', pageId: 'p1', kind: 'headline', xIn: 1, yIn: 2, wIn: 3, hIn: 1, rotationDeg: 0, z: 1, locked: false, style: {}, content: { type: 'text', text: 'Hi' } },
    ] },
  ],
}

describe('toDoc', () => {
  it('orders pages by index and blocks by z, and validates', () => {
    const doc = toDoc(row)
    expect(doc.pages.map((p) => p.id)).toEqual(['p1', 'p2'])
    expect(doc.pages[0].blocks[0]).toMatchObject({ id: 'b1', kind: 'headline', content: { type: 'text', text: 'Hi' } })
    expect(doc.brief).toEqual({ names: 'R & N' })
  })
  it('throws on a corrupt block kind', () => {
    const bad = { ...row, pages: [{ ...row.pages[1], blocks: [{ ...row.pages[1].blocks[0], kind: 'nope' }] }] }
    expect(() => toDoc(bad)).toThrow()
  })
})
```

- [ ] **Step 4: Run to verify it fails**

Run: `npx vitest run src/data/docMapper.test.ts` → FAIL (module missing).

- [ ] **Step 5: Implement the mapper**

`src/data/docMapper.ts`:
```ts
import type { Block, Page, Publication } from '@prisma/client'
import { docSchema } from '@/domain/schema'
import type { PublicationDoc } from '@/domain/types'

export type PublicationRow = Publication & { pages: (Page & { blocks: Block[] })[] }

export function toDoc(row: PublicationRow): PublicationDoc {
  const pages = [...row.pages]
    .sort((a, b) => a.index - b.index)
    .map((p) => ({
      id: p.id,
      index: p.index,
      background: p.background,
      blocks: [...p.blocks].sort((a, b) => a.z - b.z).map((b) => ({
        id: b.id, kind: b.kind, xIn: b.xIn, yIn: b.yIn, wIn: b.wIn, hIn: b.hIn,
        rotationDeg: b.rotationDeg, z: b.z, locked: b.locked, style: b.style, content: b.content,
      })),
    }))
  return docSchema.parse({
    id: row.id, slug: row.slug, title: row.title, mastheadText: row.mastheadText,
    pageWidthIn: row.pageWidthIn, pageHeightIn: row.pageHeightIn, bleedIn: row.bleedIn, safeIn: row.safeIn,
    theme: row.theme, brief: row.brief, pages,
  })
}
```

- [ ] **Step 6: Run to verify it passes**

Run: `npx vitest run src/data/docMapper.test.ts` → PASS.

- [ ] **Step 7: Write the failing integration test**

`src/data/publicationRepo.integration.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { addBlock, newBlock, removePage, updateBlock } from '@/domain/doc'
import { prisma } from './prisma'
import { createPublication, getDoc, listPublications, saveDoc } from './publicationRepo'

describe('publicationRepo (needs DATABASE_URL + running db)', () => {
  it('creates, saves a mutated doc, and reads it back identically', async () => {
    const created = await createPublication({ title: 'Integration Paper' })
    expect(created.pages).toHaveLength(4)
    expect(created.slug).toMatch(/^integration-paper-[a-z0-9]{6}$/)

    let doc = addBlock(created, created.pages[0].id, newBlock('story', { content: { type: 'text', text: 'Body' } }))
    doc = updateBlock(doc, doc.pages[0].blocks[0].id, { xIn: -0.25, rotationDeg: 3 })
    doc = removePage(doc, doc.pages[3].id)
    await saveDoc(doc)

    const back = await getDoc(doc.id)
    expect(back).toEqual(doc)

    const list = await listPublications()
    expect(list.some((p) => p.id === doc.id)).toBe(true)

    await prisma.publication.delete({ where: { id: doc.id } })
  })
  it('returns null for an unknown id', async () => {
    expect(await getDoc('does-not-exist')).toBeNull()
  })
})
```

- [ ] **Step 8: Run to verify it fails**

Run: `npm run test:integration` → FAIL (module missing).

- [ ] **Step 9: Implement the repository**

`src/data/publicationRepo.ts`:
```ts
import type { Prisma } from '@prisma/client'
import { createDoc } from '@/domain/doc'
import { slugify } from '@/domain/slug'
import type { Block, PublicationDoc } from '@/domain/types'
import { toDoc } from './docMapper'
import { prisma } from './prisma'

const json = (v: unknown): Prisma.InputJsonValue => v as Prisma.InputJsonValue

const include = { pages: { include: { blocks: true } } } as const

export async function createPublication(input: { title: string }): Promise<PublicationDoc> {
  const title = input.title.trim()
  if (!title) throw new Error('Title is required')
  const draft = createDoc({ slug: slugify(title), title })
  const row = await prisma.publication.create({
    data: {
      id: draft.id, slug: draft.slug, title: draft.title, mastheadText: draft.mastheadText,
      pageWidthIn: draft.pageWidthIn, pageHeightIn: draft.pageHeightIn, bleedIn: draft.bleedIn, safeIn: draft.safeIn,
      theme: json(draft.theme), brief: json(draft.brief),
      pages: { create: draft.pages.map((p) => ({ id: p.id, index: p.index, background: p.background })) },
    },
    include,
  })
  return toDoc(row)
}

export async function getDoc(id: string): Promise<PublicationDoc | null> {
  const row = await prisma.publication.findUnique({ where: { id }, include })
  return row ? toDoc(row) : null
}

export async function listPublications(): Promise<{ id: string; slug: string; title: string; updatedAt: Date }[]> {
  return prisma.publication.findMany({ select: { id: true, slug: true, title: true, updatedAt: true }, orderBy: { updatedAt: 'desc' } })
}

const blockData = (b: Block, pageId: string) => ({
  pageId, kind: b.kind, xIn: b.xIn, yIn: b.yIn, wIn: b.wIn, hIn: b.hIn,
  rotationDeg: b.rotationDeg, z: b.z, locked: b.locked, style: json(b.style), content: json(b.content),
})

export async function saveDoc(doc: PublicationDoc): Promise<void> {
  const pageIds = doc.pages.map((p) => p.id)
  const blockIds = doc.pages.flatMap((p) => p.blocks.map((b) => b.id))
  await prisma.$transaction(async (tx) => {
    await tx.publication.update({
      where: { id: doc.id },
      data: {
        title: doc.title, mastheadText: doc.mastheadText, slug: doc.slug,
        pageWidthIn: doc.pageWidthIn, pageHeightIn: doc.pageHeightIn, bleedIn: doc.bleedIn, safeIn: doc.safeIn,
        theme: json(doc.theme), brief: json(doc.brief),
      },
    })
    await tx.page.deleteMany({ where: { publicationId: doc.id, id: { notIn: pageIds } } })
    for (const page of doc.pages) {
      await tx.page.upsert({
        where: { id: page.id },
        create: { id: page.id, publicationId: doc.id, index: page.index, background: page.background },
        update: { index: page.index, background: page.background },
      })
    }
    await tx.block.deleteMany({ where: { page: { publicationId: doc.id }, id: { notIn: blockIds } } })
    for (const page of doc.pages) {
      for (const b of page.blocks) {
        await tx.block.upsert({ where: { id: b.id }, create: { id: b.id, ...blockData(b, page.id) }, update: blockData(b, page.id) })
      }
    }
  })
}
```

- [ ] **Step 10: Run integration + unit tests**

Run: `npm run test:integration` → PASS (2 tests). Run: `npx vitest run` → PASS.

- [ ] **Step 11: Commit**

```powershell
git add docker-compose.yml prisma src/data package.json package-lock.json
git commit -m "feat: prisma schema, dev database, publication repository"
```

---

### Task 5: Passphrase auth, session cookie, rate limit, middleware

**Files:**
- Create: `src/config/env.ts`, `src/config/env.test.ts`, `src/auth/session.ts`, `src/auth/session.test.ts`, `src/auth/passphrase.ts`, `src/auth/passphrase.test.ts`, `src/auth/rateLimit.ts`, `src/auth/rateLimit.test.ts`, `src/auth/publicPaths.ts`, `src/auth/publicPaths.test.ts`, `src/lib/apiResponse.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/login/page.tsx`, `src/middleware.ts`

**Interfaces:**
- Produces: `env(): Env`, `parseEnv(source)`; `SESSION_COOKIE = 'gazette_session'`, `SESSION_TTL_SECONDS`, `createSessionToken(secret, nowMs?)`, `verifySessionToken(token, secret)`; `checkPassphrase(input, expected)`; `createRateLimiter({ max, windowMs })` → `{ hit(key, now?) => { allowed, retryAfterMs }, reset(key) }`; `isPublicPath(pathname)`; `ok(data, init?)`, `fail(error, status)` returning `NextResponse`.

- [ ] **Step 1: Write failing env test**

`src/config/env.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'

const good = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  EDITOR_PASSPHRASE: 'correct horse battery',
  SESSION_SECRET: 'x'.repeat(32),
}

describe('parseEnv', () => {
  it('accepts a complete env and defaults NODE_ENV', () => {
    expect(parseEnv(good).NODE_ENV).toBe('development')
  })
  it('names the missing or short keys', () => {
    expect(() => parseEnv({ ...good, SESSION_SECRET: 'short' })).toThrow(/SESSION_SECRET/)
    expect(() => parseEnv({ ...good, EDITOR_PASSPHRASE: undefined })).toThrow(/EDITOR_PASSPHRASE/)
  })
})
```

- [ ] **Step 2: Run to verify it fails, then implement env**

Run: `npx vitest run src/config` → FAIL.

`src/config/env.ts`:
```ts
import { z } from 'zod'

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  EDITOR_PASSPHRASE: z.string().min(8),
  SESSION_SECRET: z.string().min(32),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
})

export type Env = z.infer<typeof schema>

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source)
  if (result.success) return result.data
  const keys = result.error.issues.map((i) => i.path.join('.')).join(', ')
  throw new Error(`Invalid environment: ${keys}`)
}

let cached: Env | undefined
export function env(): Env {
  cached ??= parseEnv(process.env)
  return cached
}
```
Run: `npx vitest run src/config` → PASS.

- [ ] **Step 3: Write failing session, passphrase, rate-limit, public-path tests**

`src/auth/session.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { createSessionToken, SESSION_TTL_SECONDS, verifySessionToken } from './session'

const secret = 's'.repeat(32)

describe('session tokens', () => {
  it('round-trips with the right secret', async () => {
    const token = await createSessionToken(secret)
    expect(await verifySessionToken(token, secret)).toBe(true)
  })
  it('rejects wrong secret, tampering, and expiry', async () => {
    const token = await createSessionToken(secret)
    expect(await verifySessionToken(token, 'w'.repeat(32))).toBe(false)
    expect(await verifySessionToken(token.slice(0, -2) + 'zz', secret)).toBe(false)
    const old = await createSessionToken(secret, Date.now() - (SESSION_TTL_SECONDS + 60) * 1000)
    expect(await verifySessionToken(old, secret)).toBe(false)
    expect(await verifySessionToken('garbage', secret)).toBe(false)
  })
})
```

`src/auth/passphrase.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { checkPassphrase } from './passphrase'

describe('checkPassphrase', () => {
  it('matches exact, rejects different length and different content', () => {
    expect(checkPassphrase('open sesame', 'open sesame')).toBe(true)
    expect(checkPassphrase('open sesam', 'open sesame')).toBe(false)
    expect(checkPassphrase('open sesamf', 'open sesame')).toBe(false)
  })
})
```

`src/auth/rateLimit.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { createRateLimiter } from './rateLimit'

describe('rate limiter', () => {
  it('allows max hits per window then blocks with retryAfter, per key', () => {
    const rl = createRateLimiter({ max: 5, windowMs: 1000 })
    for (let i = 0; i < 5; i++) expect(rl.hit('a', 0).allowed).toBe(true)
    const blocked = rl.hit('a', 100)
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterMs).toBe(900)
    expect(rl.hit('b', 100).allowed).toBe(true)
  })
  it('frees up when the window slides and on reset', () => {
    const rl = createRateLimiter({ max: 2, windowMs: 1000 })
    rl.hit('a', 0); rl.hit('a', 0)
    expect(rl.hit('a', 999).allowed).toBe(false)
    expect(rl.hit('a', 1001).allowed).toBe(true)
    rl.reset('a')
    expect(rl.hit('a', 1001).allowed).toBe(true)
  })
})
```

`src/auth/publicPaths.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { isPublicPath } from './publicPaths'

describe('isPublicPath', () => {
  it('opens login, the login API, and the reader; guards everything else', () => {
    expect(isPublicPath('/login')).toBe(true)
    expect(isPublicPath('/api/auth/login')).toBe(true)
    expect(isPublicPath('/read/abc')).toBe(true)
    expect(isPublicPath('/read')).toBe(true)
    expect(isPublicPath('/readme')).toBe(false)
    expect(isPublicPath('/editor')).toBe(false)
    expect(isPublicPath('/api/publications')).toBe(false)
    expect(isPublicPath('/')).toBe(false)
  })
})
```

- [ ] **Step 4: Run to verify they fail**

Run: `npx vitest run src/auth` → FAIL (modules missing).

- [ ] **Step 5: Implement auth modules**

`src/auth/session.ts`:
```ts
import { jwtVerify, SignJWT } from 'jose'

export const SESSION_COOKIE = 'gazette_session'
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30

const key = (secret: string) => new TextEncoder().encode(secret)

export async function createSessionToken(secret: string, nowMs = Date.now()): Promise<string> {
  const iat = Math.floor(nowMs / 1000)
  return new SignJWT({ role: 'editor' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(iat)
    .setExpirationTime(iat + SESSION_TTL_SECONDS)
    .sign(key(secret))
}

export async function verifySessionToken(token: string, secret: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ['HS256'] })
    return payload.role === 'editor'
  } catch {
    return false
  }
}
```

`src/auth/passphrase.ts`:
```ts
import { timingSafeEqual } from 'node:crypto'

export function checkPassphrase(input: string, expected: string): boolean {
  const a = Buffer.from(input, 'utf8')
  const b = Buffer.from(expected, 'utf8')
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}
```

`src/auth/rateLimit.ts`:
```ts
export interface RateLimiter {
  hit: (key: string, now?: number) => { allowed: boolean; retryAfterMs: number }
  reset: (key: string) => void
}

export function createRateLimiter({ max, windowMs }: { max: number; windowMs: number }): RateLimiter {
  const hits = new Map<string, number[]>()
  return {
    hit(key, now = Date.now()) {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
      if (recent.length >= max) {
        hits.set(key, recent)
        return { allowed: false, retryAfterMs: windowMs - (now - recent[0]) }
      }
      hits.set(key, [...recent, now])
      return { allowed: true, retryAfterMs: 0 }
    },
    reset(key) {
      hits.delete(key)
    },
  }
}
```

`src/auth/publicPaths.ts`:
```ts
const PUBLIC = [/^\/login$/, /^\/api\/auth\/login$/, /^\/read(\/|$)/]

export function isPublicPath(pathname: string): boolean {
  return PUBLIC.some((re) => re.test(pathname))
}
```

`src/lib/apiResponse.ts`:
```ts
import { NextResponse } from 'next/server'

export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json({ success: true, data, error: null }, init)
}

export function fail(error: string, status: number, headers?: Record<string, string>): NextResponse {
  return NextResponse.json({ success: false, data: null, error }, { status, headers })
}
```

- [ ] **Step 6: Run to verify they pass**

Run: `npx vitest run src/auth src/config` → PASS.

- [ ] **Step 7: Routes, login page, middleware (verified by the e2e in Task 10 and manually now)**

`src/app/api/auth/login/route.ts`:
```ts
import { z } from 'zod'
import { checkPassphrase } from '@/auth/passphrase'
import { createRateLimiter } from '@/auth/rateLimit'
import { createSessionToken, SESSION_COOKIE, SESSION_TTL_SECONDS } from '@/auth/session'
import { env } from '@/config/env'
import { fail, ok } from '@/lib/apiResponse'

const bodySchema = z.object({ passphrase: z.string().min(1).max(200) })
const limiter = createRateLimiter({ max: 5, windowMs: 15 * 60 * 1000 })

const clientKey = (req: Request): string => req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'

export async function POST(req: Request) {
  const key = clientKey(req)
  const { allowed, retryAfterMs } = limiter.hit(key)
  if (!allowed) return fail('Too many attempts. Try again later.', 429, { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) })

  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('Passphrase is required.', 400)
  if (!checkPassphrase(parsed.data.passphrase, env().EDITOR_PASSPHRASE)) return fail('Wrong passphrase.', 401)

  limiter.reset(key)
  const token = await createSessionToken(env().SESSION_SECRET)
  const res = ok({ loggedIn: true })
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: env().NODE_ENV === 'production', path: '/', maxAge: SESSION_TTL_SECONDS,
  })
  return res
}
```

`src/app/api/auth/logout/route.ts`:
```ts
import { SESSION_COOKIE } from '@/auth/session'
import { ok } from '@/lib/apiResponse'

export async function POST() {
  const res = ok({ loggedIn: false })
  res.cookies.set(SESSION_COOKIE, '', { path: '/', maxAge: 0 })
  return res
}
```

`src/app/login/page.tsx`:
```tsx
'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { FormEvent, Suspense, useState } from 'react'

function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await fetch('/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ passphrase }),
    })
    const body = (await res.json()) as { success: boolean; error: string | null }
    setBusy(false)
    if (!body.success) return setError(body.error ?? 'Login failed')
    router.push(params.get('next') ?? '/editor')
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-32 flex w-80 flex-col gap-3">
      <h1 className="text-xl font-semibold">Wedding Gazette</h1>
      <label className="text-sm" htmlFor="passphrase">Editor passphrase</label>
      <input id="passphrase" type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)}
        className="rounded border px-3 py-2" autoFocus />
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={busy || !passphrase} className="rounded bg-black px-3 py-2 text-white disabled:opacity-50">
        {busy ? 'Checking…' : 'Enter'}
      </button>
    </form>
  )
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>
}
```

`src/middleware.ts`:
```ts
import { NextResponse, type NextRequest } from 'next/server'
import { isPublicPath } from '@/auth/publicPaths'
import { SESSION_COOKIE, verifySessionToken } from '@/auth/session'

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  if (isPublicPath(pathname)) return NextResponse.next()

  const token = req.cookies.get(SESSION_COOKIE)?.value
  const secret = process.env.SESSION_SECRET
  const authed = token && secret ? await verifySessionToken(token, secret) : false
  if (authed) return NextResponse.next()

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ success: false, data: null, error: 'Unauthorized' }, { status: 401 })
  }
  const url = req.nextUrl.clone()
  url.pathname = '/login'
  url.searchParams.set('next', pathname)
  return NextResponse.redirect(url)
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }
```

Replace `src/app/page.tsx` with:
```tsx
import { redirect } from 'next/navigation'

export default function Home() {
  redirect('/editor')
}
```

- [ ] **Step 8: Manual check**

Run `npm run dev`. Visit `http://localhost:3000/editor` → redirected to `/login?next=/editor`. Wrong passphrase → "Wrong passphrase." Sixth wrong attempt → "Too many attempts." Correct passphrase → redirected to `/editor` (404 for now, expected). `curl http://localhost:3000/api/publications` → 401 JSON.

- [ ] **Step 9: Commit**

```powershell
git add src/config src/auth src/lib src/app/api/auth src/app/login src/middleware.ts src/app/page.tsx
git commit -m "feat: passphrase login with signed session cookie, rate limit, middleware"
```

---

### Task 6: Shared renderer skeleton (page surface + block view)

**Files:**
- Create: `src/renderer/PageSurface.tsx`, `src/renderer/BlockView.tsx`, `src/renderer/BlockBody.tsx`, `src/renderer/PageView.tsx`, `src/renderer/PageView.test.tsx`

**Interfaces:**
- Produces:
  - `PageSurface({ widthIn, heightIn, bleedIn, safeIn, scale, theme, background, showGuides?, children })`
  - `BlockView({ block, scale, selected?, onSelect?, registerRef? })` renders `div[data-block-id][data-testid="block-<id>"]` absolutely positioned in px = inches × `scale`
  - `BlockBody({ block })` (kind switch; Phase 2 replaces bodies)
  - `PageView({ page, scale, selectedBlockId?, onSelect?, registerRef? })` renders blocks sorted by z.

- [ ] **Step 1: Write the failing renderer test**

`src/renderer/PageView.test.tsx`:
```tsx
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { PageView } from './PageView'

describe('PageView', () => {
  it('positions blocks in px from inches and renders text content', () => {
    let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    doc = addBlock(doc, 'id-1', newBlock('headline', { xIn: 1, yIn: 2, wIn: 3, hIn: 0.5, rotationDeg: 5, content: { type: 'text', text: 'Big News' } }, sequentialIds('b')))
    doc = addBlock(doc, 'id-1', newBlock('photo', {}, sequentialIds('c')))
    const onSelect = vi.fn()
    render(<PageView page={doc.pages[0]} scale={96} onSelect={onSelect} selectedBlockId="c-1" />)
    const el = screen.getByTestId('block-b-1')
    expect(el).toHaveStyle({ left: '96px', top: '192px', width: '288px', height: '48px', zIndex: '1' })
    expect(el.style.transform).toContain('rotate(5deg)')
    expect(screen.getByText('Big News')).toBeInTheDocument()
    expect(screen.getByText('photo')).toBeInTheDocument()
    expect(screen.getByTestId('block-c-1')).toHaveAttribute('data-selected', 'true')
    fireEvent.mouseDown(el)
    expect(onSelect).toHaveBeenCalledWith('b-1')
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/renderer` → FAIL.

- [ ] **Step 3: Implement the renderer**

`src/renderer/BlockBody.tsx`:
```tsx
import type { Block } from '@/domain/types'

const textOf = (block: Block): string | null => (block.content.type === 'text' ? block.content.text : null)

export function BlockBody({ block }: { block: Block }) {
  const text = textOf(block)
  switch (block.kind) {
    case 'masthead':
      return <div className="flex h-full items-center justify-center text-center text-[2.4em] font-bold uppercase tracking-wide">{text ?? 'Masthead'}</div>
    case 'headline':
      return <div className="text-[1.6em] font-bold leading-tight">{text ?? 'Headline'}</div>
    case 'story':
      return <div className="h-full overflow-hidden text-justify text-[0.75em] leading-snug [column-count:2] [column-gap:0.15in]">{text ?? 'Story body'}</div>
    case 'pullquote':
      return <div className="border-y-2 py-2 text-center text-[1.1em] italic">{text ?? 'Pull quote'}</div>
    case 'rule':
      return <div className="h-full border-t-2" />
    default:
      return <div className="flex h-full items-center justify-center border border-dashed text-[0.7em] uppercase opacity-60">{text ?? block.kind}</div>
  }
}
```

`src/renderer/BlockView.tsx`:
```tsx
'use client'

import type { CSSProperties, MouseEvent } from 'react'
import type { Block } from '@/domain/types'
import { BlockBody } from './BlockBody'

export interface BlockViewProps {
  block: Block
  scale: number
  selected?: boolean
  onSelect?: (blockId: string) => void
  registerRef?: (blockId: string, el: HTMLDivElement | null) => void
}

export function BlockView({ block, scale, selected = false, onSelect, registerRef }: BlockViewProps) {
  const style: CSSProperties = {
    position: 'absolute',
    left: block.xIn * scale,
    top: block.yIn * scale,
    width: block.wIn * scale,
    height: block.hIn * scale,
    transform: `rotate(${block.rotationDeg}deg)`,
    transformOrigin: 'center center',
    zIndex: block.z,
    fontSize: scale * 0.16,
  }
  const handleMouseDown = (e: MouseEvent) => {
    e.stopPropagation()
    onSelect?.(block.id)
  }
  return (
    <div
      data-block-id={block.id}
      data-testid={`block-${block.id}`}
      data-selected={selected ? 'true' : 'false'}
      data-kind={block.kind}
      ref={(el) => registerRef?.(block.id, el)}
      style={style}
      onMouseDown={handleMouseDown}
      className={selected ? 'outline outline-1 outline-blue-500' : ''}
    >
      <BlockBody block={block} />
    </div>
  )
}
```

`src/renderer/PageSurface.tsx`:
```tsx
import type { CSSProperties, ReactNode } from 'react'
import type { PageBackground, Theme } from '@/domain/types'

export interface PageSurfaceProps {
  widthIn: number
  heightIn: number
  bleedIn: number
  safeIn: number
  scale: number
  theme: Theme
  background: PageBackground
  showGuides?: boolean
  children?: ReactNode
}

export function PageSurface({ widthIn, heightIn, bleedIn, safeIn, scale, theme, background, showGuides = false, children }: PageSurfaceProps) {
  const style: CSSProperties = {
    position: 'relative',
    width: widthIn * scale,
    height: heightIn * scale,
    background: background === 'paper' ? theme.paper : 'transparent',
    color: theme.ink,
    fontFamily: `'${theme.fontBody}', serif`,
    boxShadow: '0 0 0 1px rgba(0,0,0,0.15)',
  }
  return (
    <div data-testid="page-surface" style={style}>
      {showGuides && (
        <>
          <div aria-hidden style={{ position: 'absolute', inset: -bleedIn * scale, border: '1px dashed rgba(220,38,38,0.6)', pointerEvents: 'none' }} />
          <div aria-hidden style={{ position: 'absolute', inset: safeIn * scale, border: '1px dashed rgba(37,99,235,0.5)', pointerEvents: 'none' }} />
        </>
      )}
      {children}
    </div>
  )
}
```

`src/renderer/PageView.tsx`:
```tsx
'use client'

import type { Page } from '@/domain/types'
import { BlockView } from './BlockView'

export interface PageViewProps {
  page: Page
  scale: number
  selectedBlockId?: string | null
  onSelect?: (blockId: string) => void
  registerRef?: (blockId: string, el: HTMLDivElement | null) => void
}

export function PageView({ page, scale, selectedBlockId = null, onSelect, registerRef }: PageViewProps) {
  const blocks = [...page.blocks].sort((a, b) => a.z - b.z)
  return (
    <>
      {blocks.map((block) => (
        <BlockView key={block.id} block={block} scale={scale} selected={block.id === selectedBlockId} onSelect={onSelect} registerRef={registerRef} />
      ))}
    </>
  )
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run src/renderer` → PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/renderer
git commit -m "feat: shared page/block renderer skeleton"
```

---

### Task 7: Canvas with drag/resize/rotate/snap, geometry, keyboard

**Files:**
- Create: `src/editor/geometry.ts`, `src/editor/geometry.test.ts`, `src/editor/Canvas.tsx`, `src/editor/useKeyboard.ts`, `src/editor/useKeyboard.test.tsx`

**Interfaces:**
- Consumes: `useEditorStore`, `updateBlock`, `removeBlock`, `duplicateBlock`, `PageSurface`, `PageView`, units.
- Produces: `commitDrag(leftPx, topPx, scale)`, `commitResize(widthPx, heightPx, leftPx, topPx, scale)`, `commitRotate(deg)`, `nudged(block, dxIn, dyIn)`; `Canvas()` component; `useKeyboard()` hook.

- [ ] **Step 1: Write failing geometry tests**

`src/editor/geometry.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { MIN_BLOCK_IN, SCREEN_DPI } from '@/domain/units'
import { commitDrag, commitResize, commitRotate, nudged } from './geometry'

describe('geometry', () => {
  it('commitDrag yields the same inches at zoom 0.5 and 2.0 and snaps to 1/8 in', () => {
    const half = commitDrag(1.03 * SCREEN_DPI * 0.5, 2.6 * SCREEN_DPI * 0.5, SCREEN_DPI * 0.5)
    const dbl = commitDrag(1.03 * SCREEN_DPI * 2, 2.6 * SCREEN_DPI * 2, SCREEN_DPI * 2)
    expect(half).toEqual({ xIn: 1, yIn: 2.625 })
    expect(dbl).toEqual(half)
  })
  it('commitResize snaps and clamps to the minimum size', () => {
    const r = commitResize(0.1 * SCREEN_DPI, 3.06 * SCREEN_DPI, 0.5 * SCREEN_DPI, 0.5 * SCREEN_DPI, SCREEN_DPI)
    expect(r).toEqual({ xIn: 0.5, yIn: 0.5, wIn: MIN_BLOCK_IN, hIn: 3 })
  })
  it('commitRotate normalizes into [0, 360)', () => {
    expect(commitRotate(-10)).toBe(350)
    expect(commitRotate(370.4)).toBe(10.4)
    expect(commitRotate(360)).toBe(0)
  })
  it('nudged moves by exact fractions without snapping', () => {
    const b = newBlock('ad', { xIn: 1, yIn: 1 }, sequentialIds())
    expect(nudged(b, 1 / 16, -0.25)).toEqual({ xIn: 1.0625, yIn: 0.75 })
  })
})
```

- [ ] **Step 2: Run to verify it fails, then implement geometry**

Run: `npx vitest run src/editor/geometry.test.ts` → FAIL.

`src/editor/geometry.ts`:
```ts
import type { Block } from '@/domain/types'
import { GRID_IN, MIN_BLOCK_IN, roundIn, snapIn } from '@/domain/units'

export function commitDrag(leftPx: number, topPx: number, scale: number, gridIn = GRID_IN): { xIn: number; yIn: number } {
  return { xIn: roundIn(snapIn(leftPx / scale, gridIn)), yIn: roundIn(snapIn(topPx / scale, gridIn)) }
}

export function commitResize(widthPx: number, heightPx: number, leftPx: number, topPx: number, scale: number, gridIn = GRID_IN) {
  const { xIn, yIn } = commitDrag(leftPx, topPx, scale, gridIn)
  return {
    xIn, yIn,
    wIn: roundIn(Math.max(MIN_BLOCK_IN, snapIn(widthPx / scale, gridIn))),
    hIn: roundIn(Math.max(MIN_BLOCK_IN, snapIn(heightPx / scale, gridIn))),
  }
}

export function commitRotate(deg: number): number {
  const r = ((deg % 360) + 360) % 360
  return Math.round(r * 10) / 10
}

export function nudged(block: Block, dxIn: number, dyIn: number): { xIn: number; yIn: number } {
  return { xIn: roundIn(block.xIn + dxIn), yIn: roundIn(block.yIn + dyIn) }
}
```
Run: `npx vitest run src/editor/geometry.test.ts` → PASS.

- [ ] **Step 3: Write failing keyboard test**

`src/editor/useKeyboard.test.tsx`:
```tsx
import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { addBlock, createDoc, findBlock, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useEditorStore } from './store'
import { useKeyboard } from './useKeyboard'

const key = (k: string, opts: KeyboardEventInit = {}) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...opts }))

beforeEach(() => {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  doc = addBlock(doc, 'id-1', newBlock('ad', { xIn: 1, yIn: 1 }, sequentialIds('b')))
  useEditorStore.getState().load(doc)
  useEditorStore.getState().select('b-1')
})

describe('useKeyboard', () => {
  it('nudges with arrows (1/16 in, shift 1/4 in), duplicates, deletes, undoes', () => {
    renderHook(() => useKeyboard())
    key('ArrowRight')
    key('ArrowDown', { shiftKey: true })
    expect(findBlock(useEditorStore.getState().doc!, 'b-1')!.block).toMatchObject({ xIn: 1.0625, yIn: 1.25 })
    key('d', { ctrlKey: true })
    expect(useEditorStore.getState().doc!.pages[0].blocks).toHaveLength(2)
    key('Delete')
    expect(useEditorStore.getState().doc!.pages[0].blocks).toHaveLength(1)
    key('z', { ctrlKey: true })
    expect(useEditorStore.getState().doc!.pages[0].blocks).toHaveLength(2)
    key('y', { ctrlKey: true })
    expect(useEditorStore.getState().doc!.pages[0].blocks).toHaveLength(1)
  })
  it('ignores keys while typing in an input', () => {
    renderHook(() => useKeyboard())
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
    expect(useEditorStore.getState().doc!.pages[0].blocks).toHaveLength(1)
    input.remove()
  })
})
```

- [ ] **Step 4: Run to verify it fails, then implement the hook**

Run: `npx vitest run src/editor/useKeyboard.test.tsx` → FAIL.

`src/editor/useKeyboard.ts`:
```ts
'use client'

import { useEffect } from 'react'
import { duplicateBlock, findBlock, removeBlock, updateBlock } from '@/domain/doc'
import { NUDGE_BIG_IN, NUDGE_IN } from '@/domain/units'
import { nudged } from './geometry'
import { useEditorStore } from './store'

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
}

const isTyping = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null
  if (!el || typeof el.closest !== 'function') return false
  return !!el.closest('input, textarea, select, [contenteditable="true"]')
}

export function useKeyboard(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      const { doc, selectedBlockId, apply, undo, redo } = useEditorStore.getState()
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo() }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); return redo() }
      if (!doc || !selectedBlockId) return
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); return apply((d) => duplicateBlock(d, selectedBlockId)) }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return apply((d) => removeBlock(d, selectedBlockId)) }
      const arrow = ARROWS[e.key]
      if (!arrow) return
      e.preventDefault()
      const step = e.shiftKey ? NUDGE_BIG_IN : NUDGE_IN
      apply((d) => {
        const found = findBlock(d, selectedBlockId)
        return found ? updateBlock(d, selectedBlockId, nudged(found.block, arrow[0] * step, arrow[1] * step)) : d
      })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
```
Run: `npx vitest run src/editor/useKeyboard.test.tsx` → PASS.

- [ ] **Step 5: Implement the canvas (verified manually now, e2e in Task 10)**

`src/editor/Canvas.tsx`:
```tsx
'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import Moveable, { type OnDrag, type OnDragEnd, type OnResize, type OnResizeEnd, type OnRotate, type OnRotateEnd } from 'react-moveable'
import { findBlock, updateBlock } from '@/domain/doc'
import { GRID_IN, SCREEN_DPI } from '@/domain/units'
import { PageSurface } from '@/renderer/PageSurface'
import { PageView } from '@/renderer/PageView'
import { commitDrag, commitResize, commitRotate } from './geometry'
import { useEditorStore } from './store'

const px = (v: string): number => parseFloat(v || '0')

export function Canvas() {
  const doc = useEditorStore((s) => s.doc)
  const currentPageId = useEditorStore((s) => s.currentPageId)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const zoom = useEditorStore((s) => s.zoom)
  const select = useEditorStore((s) => s.select)
  const apply = useEditorStore((s) => s.apply)

  const refs = useRef(new Map<string, HTMLDivElement>())
  const [, bump] = useState(0)
  const registerRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) refs.current.set(id, el)
    else refs.current.delete(id)
    bump((n) => n + 1)
  }, [])

  const scale = SCREEN_DPI * zoom
  const page = doc?.pages.find((p) => p.id === currentPageId)
  const selected = doc && selectedBlockId ? findBlock(doc, selectedBlockId)?.block : undefined
  const target = selectedBlockId ? refs.current.get(selectedBlockId) ?? null : null
  const guides = useMemo(
    () => Array.from(refs.current.entries()).filter(([id]) => id !== selectedBlockId).map(([, el]) => el),
    [selectedBlockId, page],
  )

  if (!doc || !page) return null

  const onDrag = (e: OnDrag) => { e.target.style.left = `${e.left}px`; e.target.style.top = `${e.top}px` }
  const onDragEnd = (e: OnDragEnd) => {
    if (!e.isDrag || !selectedBlockId) return
    const el = e.target as HTMLElement
    apply((d) => updateBlock(d, selectedBlockId, commitDrag(px(el.style.left), px(el.style.top), scale)))
  }
  const onResize = (e: OnResize) => {
    e.target.style.width = `${e.width}px`; e.target.style.height = `${e.height}px`
    e.target.style.left = `${e.drag.left}px`; e.target.style.top = `${e.drag.top}px`
  }
  const onResizeEnd = (e: OnResizeEnd) => {
    if (!e.isDrag || !selectedBlockId) return
    const el = e.target as HTMLElement
    apply((d) => updateBlock(d, selectedBlockId, commitResize(px(el.style.width), px(el.style.height), px(el.style.left), px(el.style.top), scale)))
  }
  const onRotate = (e: OnRotate) => { e.target.style.transform = `rotate(${e.rotation}deg)` }
  const onRotateEnd = (e: OnRotateEnd) => {
    if (!e.isDrag || !selectedBlockId || !e.lastEvent) return
    const deg = commitRotate(e.lastEvent.rotation)
    apply((d) => updateBlock(d, selectedBlockId, { rotationDeg: deg }))
  }

  return (
    <div className="relative flex-1 overflow-auto bg-neutral-300 p-16" onMouseDown={(e) => { if (e.target === e.currentTarget) select(null) }}>
      <div className="inline-block">
        <PageSurface widthIn={doc.pageWidthIn} heightIn={doc.pageHeightIn} bleedIn={doc.bleedIn} safeIn={doc.safeIn}
          scale={scale} theme={doc.theme} background={page.background} showGuides>
          <PageView page={page} scale={scale} selectedBlockId={selectedBlockId} onSelect={select} registerRef={registerRef} />
        </PageSurface>
      </div>
      {target && selected && !selected.locked && (
        <Moveable
          key={`${selectedBlockId}-${zoom}`}
          target={target}
          draggable resizable rotatable snappable
          origin={false}
          throttleRotate={0.5}
          snapThreshold={6}
          snapGridWidth={GRID_IN * scale}
          snapGridHeight={GRID_IN * scale}
          elementGuidelines={guides}
          verticalGuidelines={[(doc.pageWidthIn / 2) * scale]}
          horizontalGuidelines={[(doc.pageHeightIn / 2) * scale]}
          onDrag={onDrag} onDragEnd={onDragEnd}
          onResize={onResize} onResizeEnd={onResizeEnd}
          onRotate={onRotate} onRotateEnd={onRotateEnd}
        />
      )}
    </div>
  )
}
```

Note for the implementer: Moveable's `verticalGuidelines`/`horizontalGuidelines` are measured against Moveable's container (the page surface's offset parent). If the centre guide draws offset from the page centre in the manual check, pass `rootContainer` and `container` pointing at the page-surface element (capture it with a ref on the `inline-block` wrapper) — that is the documented fix, not a redesign.

- [ ] **Step 6: Run all tests and typecheck**

Run: `npx vitest run` → PASS. Run: `npx tsc --noEmit` → no errors.

- [ ] **Step 7: Commit**

```powershell
git add src/editor/geometry.ts src/editor/geometry.test.ts src/editor/Canvas.tsx src/editor/useKeyboard.ts src/editor/useKeyboard.test.tsx
git commit -m "feat: freeform canvas with drag/resize/rotate/snap and keyboard nudges"
```

---

### Task 8: Editor shell — page rail, toolbar, layers, editor route

**Files:**
- Create: `src/editor/Editor.tsx`, `src/editor/PageRail.tsx`, `src/editor/PageRail.test.tsx`, `src/editor/Toolbar.tsx`, `src/editor/Toolbar.test.tsx`, `src/editor/LayersPanel.tsx`, `src/app/(editor)/editor/[id]/page.tsx`, `src/app/(editor)/editor/layout.tsx`

**Interfaces:**
- Consumes: store, reducers, `Canvas`, `useKeyboard`, `getDoc`.
- Produces: `Editor({ doc })` client root; `PageRail()`, `Toolbar()`, `LayersPanel()`; route `/editor/[id]`.

- [ ] **Step 1: Write failing PageRail and Toolbar tests**

`src/editor/PageRail.test.tsx`:
```tsx
import { render, screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { createDoc } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { PageRail } from './PageRail'
import { useEditorStore } from './store'

beforeEach(() => useEditorStore.getState().load(createDoc({ slug: 's', title: 'T' }, sequentialIds())))

describe('PageRail', () => {
  it('lists pages, selects, adds, and warns when not a multiple of 4', () => {
    render(<PageRail />)
    expect(screen.getAllByRole('button', { name: /^Page \d+$/ })).toHaveLength(4)
    expect(screen.queryByText(/multiple of 4/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Page 3' }))
    expect(useEditorStore.getState().currentPageId).toBe('id-3')
    fireEvent.click(screen.getByRole('button', { name: 'Add page' }))
    expect(useEditorStore.getState().doc!.pages).toHaveLength(5)
    expect(screen.getByText(/multiple of 4/)).toBeInTheDocument()
  })
  it('deletes the current page after confirm and moves pages', () => {
    window.confirm = () => true
    render(<PageRail />)
    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Move page down' }))
    expect(useEditorStore.getState().doc!.pages.map((p) => p.id)).toEqual(['id-1', 'id-3', 'id-2', 'id-4'])
    fireEvent.click(screen.getByRole('button', { name: 'Delete page' }))
    expect(useEditorStore.getState().doc!.pages).toHaveLength(3)
  })
})
```

`src/editor/Toolbar.test.tsx`:
```tsx
import { render, screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { createDoc } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useEditorStore } from './store'
import { Toolbar } from './Toolbar'

beforeEach(() => useEditorStore.getState().load(createDoc({ slug: 's', title: 'T' }, sequentialIds())))

describe('Toolbar', () => {
  it('adds a block of the chosen kind to the current page and selects it', () => {
    render(<Toolbar />)
    fireEvent.change(screen.getByLabelText('Add block'), { target: { value: 'headline' } })
    const s = useEditorStore.getState()
    expect(s.doc!.pages[0].blocks).toHaveLength(1)
    expect(s.doc!.pages[0].blocks[0].kind).toBe('headline')
    expect(s.selectedBlockId).toBe(s.doc!.pages[0].blocks[0].id)
  })
  it('changes zoom and exposes undo/redo state', () => {
    render(<Toolbar />)
    fireEvent.change(screen.getByLabelText('Zoom'), { target: { value: '1' } })
    expect(useEditorStore.getState().zoom).toBe(1)
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Add block'), { target: { value: 'ad' } })
    expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(useEditorStore.getState().doc!.pages[0].blocks).toHaveLength(0)
  })
})
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/editor/PageRail.test.tsx src/editor/Toolbar.test.tsx` → FAIL.

- [ ] **Step 3: Implement rail, toolbar, layers, editor, route**

`src/editor/PageRail.tsx`:
```tsx
'use client'

import { addPage, movePage, removePage } from '@/domain/doc'
import { useEditorStore } from './store'

export function PageRail() {
  const doc = useEditorStore((s) => s.doc)
  const currentPageId = useEditorStore((s) => s.currentPageId)
  const setCurrentPage = useEditorStore((s) => s.setCurrentPage)
  const apply = useEditorStore((s) => s.apply)
  if (!doc) return null
  const current = doc.pages.find((p) => p.id === currentPageId)
  const notMultipleOf4 = doc.pages.length % 4 !== 0

  return (
    <aside className="flex w-40 flex-col gap-2 border-r bg-white p-2 text-sm">
      <div className="flex flex-col gap-1">
        {doc.pages.map((p) => (
          <button key={p.id} type="button" onClick={() => setCurrentPage(p.id)}
            className={`rounded border px-2 py-1 text-left ${p.id === currentPageId ? 'bg-black text-white' : ''}`}>
            Page {p.index + 1}
          </button>
        ))}
      </div>
      <button type="button" className="rounded border px-2 py-1" onClick={() => apply((d) => addPage(d))}>Add page</button>
      {current && (
        <div className="flex gap-1">
          <button type="button" aria-label="Move page up" className="rounded border px-2" onClick={() => apply((d) => movePage(d, current.id, current.index - 1))}>↑</button>
          <button type="button" aria-label="Move page down" className="rounded border px-2" onClick={() => apply((d) => movePage(d, current.id, current.index + 1))}>↓</button>
          <button type="button" aria-label="Delete page" className="rounded border px-2 text-red-700"
            onClick={() => { if (window.confirm(`Delete page ${current.index + 1}?`)) apply((d) => removePage(d, current.id)) }}>✕</button>
        </div>
      )}
      {notMultipleOf4 && <p className="rounded bg-amber-100 p-2 text-xs text-amber-900">Print needs a multiple of 4 pages ({doc.pages.length} now).</p>}
    </aside>
  )
}
```

`src/editor/Toolbar.tsx`:
```tsx
'use client'

import { addBlock, newBlock } from '@/domain/doc'
import { BLOCK_KINDS, type BlockKind } from '@/domain/types'
import { useEditorStore } from './store'

const ZOOMS = [0.25, 0.5, 0.75, 1, 1.5, 2]

export function Toolbar() {
  const doc = useEditorStore((s) => s.doc)
  const currentPageId = useEditorStore((s) => s.currentPageId)
  const zoom = useEditorStore((s) => s.zoom)
  const setZoom = useEditorStore((s) => s.setZoom)
  const apply = useEditorStore((s) => s.apply)
  const select = useEditorStore((s) => s.select)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const canUndo = useEditorStore((s) => s.past.length > 0)
  const canRedo = useEditorStore((s) => s.future.length > 0)
  const saveState = useEditorStore((s) => s.saveState)
  const dirty = useEditorStore((s) => s.dirty)

  const add = (kind: BlockKind) => {
    if (!currentPageId) return
    const block = newBlock(kind)
    apply((d) => addBlock(d, currentPageId, block))
    select(block.id)
  }

  return (
    <header className="flex items-center gap-3 border-b bg-white px-3 py-2 text-sm">
      <strong>{doc?.title ?? ''}</strong>
      <span className="flex items-center gap-1">Add block
        <select aria-label="Add block" value="" onChange={(e) => { if (e.target.value) add(e.target.value as BlockKind) }} className="rounded border px-1">
          <option value="">Choose…</option>
          {BLOCK_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
      </span>
      <span className="flex items-center gap-1">Zoom
        <select aria-label="Zoom" value={String(zoom)} onChange={(e) => setZoom(Number(e.target.value))} className="rounded border px-1">
          {ZOOMS.map((z) => <option key={z} value={String(z)}>{Math.round(z * 100)}%</option>)}
        </select>
      </span>
      <button type="button" onClick={undo} disabled={!canUndo} className="rounded border px-2 disabled:opacity-40">Undo</button>
      <button type="button" onClick={redo} disabled={!canRedo} className="rounded border px-2 disabled:opacity-40">Redo</button>
      <span className="ml-auto text-xs text-neutral-600" data-testid="save-state">
        {saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Save failed — retrying' : dirty ? 'Unsaved changes' : 'Saved'}
      </span>
    </header>
  )
}
```

`src/editor/LayersPanel.tsx`:
```tsx
'use client'

import { reorderBlockZ, updateBlock } from '@/domain/doc'
import { useEditorStore } from './store'

export function LayersPanel() {
  const doc = useEditorStore((s) => s.doc)
  const currentPageId = useEditorStore((s) => s.currentPageId)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const select = useEditorStore((s) => s.select)
  const apply = useEditorStore((s) => s.apply)
  const page = doc?.pages.find((p) => p.id === currentPageId)
  if (!page) return null
  const blocks = [...page.blocks].sort((a, b) => b.z - a.z)

  return (
    <aside className="flex w-64 flex-col gap-1 border-l bg-white p-2 text-sm">
      <h2 className="font-semibold">Layers</h2>
      {blocks.length === 0 && <p className="text-xs text-neutral-500">No blocks on this page.</p>}
      {blocks.map((b) => (
        <div key={b.id} className={`flex items-center gap-1 rounded border px-2 py-1 ${b.id === selectedBlockId ? 'bg-neutral-100' : ''}`}>
          <button type="button" className="flex-1 text-left" onClick={() => select(b.id)}>{b.kind}{b.locked ? ' 🔒' : ''}</button>
          <button type="button" aria-label="Bring forward" onClick={() => apply((d) => reorderBlockZ(d, b.id, 'forward'))}>▲</button>
          <button type="button" aria-label="Send backward" onClick={() => apply((d) => reorderBlockZ(d, b.id, 'backward'))}>▼</button>
          <button type="button" aria-label={b.locked ? 'Unlock' : 'Lock'} onClick={() => apply((d) => updateBlock(d, b.id, { locked: !b.locked }))}>{b.locked ? '🔓' : '🔒'}</button>
        </div>
      ))}
    </aside>
  )
}
```

`src/editor/Editor.tsx`:
```tsx
'use client'

import { useEffect } from 'react'
import type { PublicationDoc } from '@/domain/types'
import { Canvas } from './Canvas'
import { LayersPanel } from './LayersPanel'
import { PageRail } from './PageRail'
import { useEditorStore } from './store'
import { Toolbar } from './Toolbar'
import { useAutosave } from './useAutosave'
import { useKeyboard } from './useKeyboard'

export function Editor({ doc }: { doc: PublicationDoc }) {
  const load = useEditorStore((s) => s.load)
  const loadedId = useEditorStore((s) => s.doc?.id)
  useEffect(() => { if (loadedId !== doc.id) load(doc) }, [doc, loadedId, load])
  useKeyboard()
  useAutosave()
  if (loadedId !== doc.id) return null
  return (
    <div className="flex h-screen flex-col">
      <Toolbar />
      <div className="flex min-h-0 flex-1">
        <PageRail />
        <Canvas />
        <LayersPanel />
      </div>
    </div>
  )
}
```
(`useAutosave` is created in Task 9; until then, create `src/editor/useAutosave.ts` exporting an empty `export function useAutosave(): void {}` so this compiles, and replace it in Task 9.)

`src/app/(editor)/editor/layout.tsx`:
```tsx
export default function EditorLayout({ children }: { children: React.ReactNode }) {
  return <div className="bg-neutral-100 text-neutral-900">{children}</div>
}
```

`src/app/(editor)/editor/[id]/page.tsx`:
```tsx
import { notFound } from 'next/navigation'
import { getDoc } from '@/data/publicationRepo'
import { Editor } from '@/editor/Editor'

export const dynamic = 'force-dynamic'

export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const doc = await getDoc(id)
  if (!doc) notFound()
  return <Editor doc={doc} />
}
```

- [ ] **Step 4: Run tests, typecheck, and a manual check**

Run: `npx vitest run` → PASS. Run: `npx tsc --noEmit` → clean.
Manual check is deferred to Task 9 step 6, which adds the "New paper" button (there is no UI yet to create a publication). At that point: add a headline, drag it, resize it, rotate it, nudge with arrows, undo. The blue centre guide should appear when the block crosses page centre (see the note in Task 7 if it is offset).

- [ ] **Step 5: Commit**

```powershell
git add src/editor src/app/(editor)
git commit -m "feat: editor shell with page rail, toolbar, layers panel, and route"
```

---

### Task 9: Publication API, autosave, and publication list page

**Files:**
- Create: `src/app/api/publications/route.ts`, `src/app/api/publications/[id]/doc/route.ts`, `src/editor/useAutosave.ts` (replace stub), `src/editor/useAutosave.test.tsx`, `src/app/(editor)/editor/page.tsx`, `src/app/(editor)/editor/NewPaperForm.tsx`

**Interfaces:**
- Produces: `GET /api/publications` → `{ success, data: {id,slug,title,updatedAt}[] }`; `POST /api/publications {title}` → `{ success, data: PublicationDoc }`; `GET /api/publications/:id/doc` → doc; `PUT /api/publications/:id/doc` (body = doc, validated by `docSchema`, `body.id` must equal `:id`) → `{ success, data: { savedAt } }`; `save(doc, fetchFn?) => Promise<'saved' | 'stale' | 'error'>`; `useAutosave(delayMs = 1500, retryMs = 5000)`.

- [ ] **Step 1: Write the failing autosave test**

`src/editor/useAutosave.test.tsx`:
```tsx
import { renderHook, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useEditorStore } from './store'
import { save, useAutosave } from './useAutosave'

const okResponse = () => new Response(JSON.stringify({ success: true, data: { savedAt: 'now' } }), { status: 200 })

beforeEach(() => {
  vi.useFakeTimers()
  useEditorStore.getState().load(createDoc({ slug: 's', title: 'T' }, sequentialIds()))
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('save', () => {
  it('PUTs the doc and marks saved', async () => {
    const fetchFn = vi.fn(async () => okResponse())
    const doc = useEditorStore.getState().doc!
    useEditorStore.getState().apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds('b'))))
    const result = await save(useEditorStore.getState().doc!, fetchFn as unknown as typeof fetch)
    expect(result).toBe('saved')
    expect(fetchFn).toHaveBeenCalledWith(`/api/publications/${doc.id}/doc`, expect.objectContaining({ method: 'PUT' }))
    expect(useEditorStore.getState().dirty).toBe(false)
  })
  it('does not mark saved when an edit happened during the request', async () => {
    let resolve!: (r: Response) => void
    const fetchFn = vi.fn(() => new Promise<Response>((r) => { resolve = r }))
    useEditorStore.getState().apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds('b'))))
    const pending = save(useEditorStore.getState().doc!, fetchFn as unknown as typeof fetch)
    useEditorStore.getState().apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds('c'))))
    resolve(okResponse())
    expect(await pending).toBe('stale')
    expect(useEditorStore.getState()).toMatchObject({ dirty: true, saveState: 'idle' })
  })
  it('marks error on a failed response and keeps dirty', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', { status: 500 }))
    useEditorStore.getState().apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds('b'))))
    expect(await save(useEditorStore.getState().doc!, fetchFn as unknown as typeof fetch)).toBe('error')
    expect(useEditorStore.getState()).toMatchObject({ dirty: true, saveState: 'error' })
  })
})

describe('useAutosave', () => {
  it('debounces and saves after the delay', async () => {
    const fetchFn = vi.fn(async () => okResponse())
    vi.stubGlobal('fetch', fetchFn)
    renderHook(() => useAutosave(1500))
    act(() => useEditorStore.getState().apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds('b')))))
    act(() => useEditorStore.getState().apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds('c')))))
    await act(async () => { await vi.advanceTimersByTimeAsync(1499) })
    expect(fetchFn).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(2) })
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(useEditorStore.getState().dirty).toBe(false)
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/editor/useAutosave.test.tsx` → FAIL (`save` not exported).

- [ ] **Step 3: Implement autosave**

`src/editor/useAutosave.ts`:
```ts
'use client'

import { useEffect } from 'react'
import type { PublicationDoc } from '@/domain/types'
import { useEditorStore } from './store'

export type SaveResult = 'saved' | 'stale' | 'error'

export async function save(doc: PublicationDoc, fetchFn: typeof fetch = fetch): Promise<SaveResult> {
  const { markSaving, markSaved, markError, markIdle } = useEditorStore.getState()
  markSaving()
  try {
    const res = await fetchFn(`/api/publications/${doc.id}/doc`, {
      method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(doc),
    })
    if (!res.ok) { markError(); return 'error' }
    if (useEditorStore.getState().doc !== doc) { markIdle(); return 'stale' }
    markSaved()
    return 'saved'
  } catch {
    markError()
    return 'error'
  }
}

export function useAutosave(delayMs = 1500, retryMs = 5000): void {
  const doc = useEditorStore((s) => s.doc)
  const dirty = useEditorStore((s) => s.dirty)
  const saveState = useEditorStore((s) => s.saveState)
  useEffect(() => {
    if (!doc || !dirty || saveState === 'saving') return
    const timer = setTimeout(() => { void save(doc) }, saveState === 'error' ? retryMs : delayMs)
    return () => clearTimeout(timer)
  }, [doc, dirty, saveState, delayMs, retryMs])
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run src/editor/useAutosave.test.tsx` → PASS (4 tests).

- [ ] **Step 5: API routes and list page (covered by Task 10 e2e)**

`src/app/api/publications/route.ts`:
```ts
import { z } from 'zod'
import { createPublication, listPublications } from '@/data/publicationRepo'
import { fail, ok } from '@/lib/apiResponse'

const createSchema = z.object({ title: z.string().trim().min(1).max(120) })

export async function GET() {
  return ok(await listPublications())
}

export async function POST(req: Request) {
  const parsed = createSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('Title is required (1–120 characters).', 400)
  try {
    return ok(await createPublication(parsed.data), { status: 201 })
  } catch (err) {
    console.error('createPublication failed', err)
    return fail('Could not create the paper.', 500)
  }
}
```

`src/app/api/publications/[id]/doc/route.ts`:
```ts
import { getDoc, saveDoc } from '@/data/publicationRepo'
import { docSchema } from '@/domain/schema'
import { fail, ok } from '@/lib/apiResponse'

type Ctx = { params: Promise<{ id: string }> }

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params
  const doc = await getDoc(id)
  return doc ? ok(doc) : fail('Not found.', 404)
}

export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params
  const parsed = docSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(`Invalid document: ${parsed.error.issues[0]?.path.join('.') ?? 'unknown field'}`, 400)
  if (parsed.data.id !== id) return fail('Document id does not match the URL.', 400)
  if (!(await getDoc(id))) return fail('Not found.', 404)
  try {
    await saveDoc(parsed.data)
    return ok({ savedAt: new Date().toISOString() })
  } catch (err) {
    console.error('saveDoc failed', err)
    return fail('Could not save.', 500)
  }
}
```

`src/app/(editor)/editor/NewPaperForm.tsx`:
```tsx
'use client'

import { useRouter } from 'next/navigation'
import { FormEvent, useState } from 'react'

export function NewPaperForm() {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const res = await fetch('/api/publications', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title }) })
    const body = (await res.json()) as { success: boolean; data: { id: string } | null; error: string | null }
    if (!body.success || !body.data) return setError(body.error ?? 'Could not create the paper.')
    router.push(`/editor/${body.data.id}`)
  }
  return (
    <form onSubmit={submit} className="flex gap-2">
      <input aria-label="Paper title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="The Lawyer-Nicole Gazette" className="rounded border px-3 py-2" />
      <button type="submit" disabled={!title.trim()} className="rounded bg-black px-3 py-2 text-white disabled:opacity-50">New paper</button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  )
}
```

`src/app/(editor)/editor/page.tsx`:
```tsx
import Link from 'next/link'
import { listPublications } from '@/data/publicationRepo'
import { NewPaperForm } from './NewPaperForm'

export const dynamic = 'force-dynamic'

export default async function EditorHome() {
  const papers = await listPublications()
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="mb-4 text-2xl font-semibold">Your papers</h1>
      <NewPaperForm />
      <ul className="mt-6 flex flex-col gap-2">
        {papers.map((p) => (
          <li key={p.id}><Link className="underline" href={`/editor/${p.id}`}>{p.title}</Link> <span className="text-xs text-neutral-500">{p.updatedAt.toLocaleString()}</span></li>
        ))}
        {papers.length === 0 && <li className="text-neutral-500">No papers yet.</li>}
      </ul>
    </main>
  )
}
```

- [ ] **Step 6: Run everything and check manually**

Run: `npx vitest run` → PASS. `npx tsc --noEmit` → clean. `npm run dev`: log in, create "Test Gazette", add a block, drag it, wait 2 s → toolbar says "Saved"; reload → block persists at the same spot. Stop docker (`docker compose stop db`) → edit → "Save failed — retrying"; start db → it recovers to "Saved".

- [ ] **Step 7: Commit**

```powershell
git add src/app/api/publications src/editor/useAutosave.ts src/editor/useAutosave.test.tsx src/app/(editor)/editor/page.tsx src/app/(editor)/editor/NewPaperForm.tsx
git commit -m "feat: publication API, debounced autosave, and paper list"
```

---

### Task 10: Playwright e2e — login, create, edit, persist

**Files:**
- Create: `playwright.config.ts`, `e2e/editor.spec.ts`
- Modify: `package.json` (already has `test:e2e`)

**Interfaces:**
- Consumes: the running app on `http://localhost:3000`, env `EDITOR_PASSPHRASE` from `.env`.

- [ ] **Step 1: Install browsers and write the config**

Run: `npx playwright install chromium`

`playwright.config.ts`:
```ts
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:3000', trace: 'retain-on-failure' },
  webServer: { command: 'npm run dev', url: 'http://localhost:3000/login', reuseExistingServer: true, timeout: 120_000 },
})
```

- [ ] **Step 2: Write the e2e (it fails until the app is fully wired; run it to see)**

`e2e/editor.spec.ts`:
```ts
import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

const passphrase = (() => {
  const line = readFileSync('.env', 'utf8').split(/\r?\n/).find((l) => l.startsWith('EDITOR_PASSPHRASE='))
  return line ? line.slice('EDITOR_PASSPHRASE='.length).replace(/^"|"$/g, '') : ''
})()

test('login, create a paper, add and drag a block, and it persists', async ({ page }) => {
  await page.goto('/editor')
  await expect(page).toHaveURL(/\/login/)
  await page.getByLabel('Editor passphrase').fill('definitely wrong')
  await page.getByRole('button', { name: 'Enter' }).click()
  await expect(page.getByRole('alert')).toHaveText('Wrong passphrase.')

  await page.getByLabel('Editor passphrase').fill(passphrase)
  await page.getByRole('button', { name: 'Enter' }).click()
  await expect(page).toHaveURL(/\/editor$/)

  const title = `E2E Gazette ${Date.now()}`
  await page.getByLabel('Paper title').fill(title)
  await page.getByRole('button', { name: 'New paper' }).click()
  await expect(page).toHaveURL(/\/editor\/[^/]+$/)

  await page.getByLabel('Add block').selectOption('headline')
  const block = page.locator('[data-kind="headline"]')
  await expect(block).toBeVisible()
  await block.click()
  await expect(block).toHaveAttribute('data-selected', 'true')
  const before = await block.boundingBox()
  const cx = before!.x + before!.width / 2
  const cy = before!.y + before!.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 120, cy + 60, { steps: 8 })
  await page.mouse.up()
  const after = await block.boundingBox()
  expect(after!.x).toBeGreaterThan(before!.x + 50)

  await expect(page.getByTestId('save-state')).toHaveText('Saved', { timeout: 10_000 })
  await page.reload()
  const reloaded = await page.locator('[data-kind="headline"]').boundingBox()
  expect(Math.abs(reloaded!.x - after!.x)).toBeLessThan(2)
  expect(Math.abs(reloaded!.y - after!.y)).toBeLessThan(2)
})
```

- [ ] **Step 3: Run it**

Run: `npm run db:up` then `npm run test:e2e`
Expected: PASS (1 test). If the drag does not move the block, the Moveable control box may be intercepting the pointer — hover the block's centre (`before.x + before.width/2`) before `mouse.down()`.

- [ ] **Step 4: Commit and tag the phase**

```powershell
git add playwright.config.ts e2e
git commit -m "test: e2e for login, create, drag, and persistence"
git tag phase-1-complete
```

---

## Phase 1 exit criteria

- `npx vitest run --coverage` passes with ≥80% on `src/domain`, `src/editor`, `src/auth`.
- `npm run test:integration` passes against the docker DB.
- `npm run test:e2e` passes.
- Manual: blocks can be dragged partly off-page and survive reload; zoom changes do not move blocks; undo after "Saved" shows "Unsaved changes" then "Saved" again.
