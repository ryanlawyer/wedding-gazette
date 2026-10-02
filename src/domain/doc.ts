import { defaultId, type IdFn } from './ids'
import { DEFAULT_PRESET, THEME_PRESETS } from './themes'
import { PAGE_NAME_MAX, type Block, type BlockKind, type Page, type PublicationDoc, type Theme } from './types'
import { MIN_BLOCK_IN, roundIn } from './units'

export const DEFAULT_THEME: Theme = THEME_PRESETS[DEFAULT_PRESET]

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

/** Sets a page's name (trimmed, capped); a blank name clears it. */
export function renamePage(doc: PublicationDoc, pageId: string, name: string): PublicationDoc {
  const clean = name.trim().slice(0, PAGE_NAME_MAX).trim()
  return mapPage(doc, pageId, (p) => {
    if ((p.name ?? '') === clean) return p
    const { name: _old, ...rest } = p
    return clean ? { ...rest, name: clean } : rest
  })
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

const normalize = (b: Block): Block => ({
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
    blocks: p.blocks.map((b) => (b.id === blockId ? normalize({ ...b, ...patch, id: b.id }) : b)),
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

const zTarget = (i: number, last: number, direction: ZDirection): number => {
  const raw = direction === 'forward' ? i + 1 : direction === 'backward' ? i - 1 : direction === 'front' ? last : 0
  return Math.max(0, Math.min(last, raw))
}

export function reorderBlockZ(doc: PublicationDoc, blockId: string, direction: ZDirection): PublicationDoc {
  const found = findBlock(doc, blockId)
  if (!found) return doc
  const sorted = [...found.page.blocks].sort((a, b) => a.z - b.z)
  const i = sorted.findIndex((b) => b.id === blockId)
  const j = zTarget(i, sorted.length - 1, direction)
  if (i === j) return doc
  const [moved] = sorted.splice(i, 1)
  sorted.splice(j, 0, moved)
  const zById = new Map(sorted.map((blk, idx) => [blk.id, idx + 1]))
  return mapPage(doc, found.page.id, (p) => ({ ...p, blocks: p.blocks.map((blk) => ({ ...blk, z: zById.get(blk.id) ?? blk.z })) }))
}
