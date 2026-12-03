'use client'

import { resolveRef } from '@/domain/content'
import type { Block, Page } from '@/domain/types'
import { SCREEN_DPI } from '@/domain/units'
import type { RearrangeRequest, RearrangeResult } from '@/layout/rearrange/schemas'
import { applyRearrange } from '@/layout/rearrange/validate'
import { describeChanges, onlyLayoutChanged } from '@/layout/tidy/changes'
import { isFixed } from '@/layout/tidy/geometry'
import { tidyPage } from '@/layout/tidy/tidy'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { callLayout } from './layoutClient'
import { canvasMeasurer } from './measureStory'
import { blockLabel } from './polishActions'

/** One row of the review list: a box's name and what changes on it. */
export interface ChangeRow { blockId: string; name: string; notes: string[] }

/** A proposed new layout for one page, ready to review. Apply only if the page is still `base`. */
export interface TidyProposal {
  pageId: string
  base: Page
  blocks: Block[]
  changes: ChangeRow[]
  /** Names of boxes that still do not fit (cut to fit the page). A proposal with any is never applied. */
  problems: string[]
  /** True when the result breaks a layout rule and cannot be applied. */
  blocked: boolean
  /** How many AI suggestions were left out because they broke a rule. */
  dropped: number
}

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length

function nameOf(block: Block): string {
  const label = blockLabel(block, useContentStore.getState().content)
  const kind = block.kind.charAt(0).toUpperCase() + block.kind.slice(1)
  return label ? `${kind}: “${label.slice(0, 50)}”` : kind
}

function currentPage(): { page: Page; doc: NonNullable<ReturnType<typeof useEditorStore.getState>['doc']> } {
  const { doc, currentPageId } = useEditorStore.getState()
  const page = doc?.pages.find((p) => p.id === currentPageId)
  if (!doc || !page) throw new Error('Open a page first.')
  if (page.blocks.length === 0) throw new Error('Put something on the page first.')
  return { doc, page }
}

/** Run Tidy on `start` (the current page, or the page after an AI arrangement) and describe the result. */
function propose(base: Page, start: Page, dropped: number): TidyProposal {
  const { doc, zoom } = useEditorStore.getState()
  if (!doc) throw new Error('Open a page first.')
  const result = tidyPage(doc, start, canvasMeasurer(SCREEN_DPI * zoom, doc.pageHeightIn, useContentStore.getState().content))
  const byId = new Map(result.blocks.map((b) => [b.id, b]))
  return {
    pageId: base.id,
    base,
    blocks: result.blocks,
    changes: describeChanges(base.blocks, result.blocks).map((c) => ({ ...c, name: nameOf(byId.get(c.blockId)!) })),
    problems: result.problems.map((id) => nameOf(byId.get(id)!)),
    // Belt and braces: a result that changed anything but layout is never offered.
    blocked: result.blocked || !onlyLayoutChanged(base.blocks, result.blocks),
    dropped,
  }
}

/** Tidy the current page: align, fit stories, stack and fill. Runs in the browser; nothing is saved yet. */
export function proposeTidy(): TidyProposal {
  const { page } = currentPage()
  return propose(page, page, 0)
}

function rearrangeRequest(doc: { pageWidthIn: number; pageHeightIn: number; safeIn: number }, page: Page): RearrangeRequest {
  const content = useContentStore.getState().content
  return {
    pageWidthIn: doc.pageWidthIn, pageHeightIn: doc.pageHeightIn, safeIn: doc.safeIn,
    boxes: page.blocks.map((b) => {
      const item = resolveRef(content, b)
      const head = b.kind === 'story' ? b.style.headSizePt : b.kind === 'headline' ? b.style.sizePt : undefined
      return {
        id: b.id, kind: b.kind, xIn: b.xIn, yIn: b.yIn, wIn: b.wIn, hIn: b.hIn, fixed: isFixed(b),
        columns: b.kind === 'story' ? Number(b.style.columns ?? 2) : undefined,
        headlinePt: typeof head === 'number' ? head : undefined,
        words: item && 'body' in item ? words(item.body) : undefined,
        label: blockLabel(b, content),
      }
    }),
  }
}

/** Ask the AI for a new arrangement of this page's boxes, keep what the rules allow, then Tidy it. */
export async function proposeRearrange(): Promise<TidyProposal> {
  const { doc, page } = currentPage()
  const reply = await callLayout<RearrangeResult>('rearrange', rearrangeRequest(doc, page))
  const latest = useEditorStore.getState().doc?.pages.find((p) => p.id === page.id)
  if (latest !== page) throw new Error('The page changed while the AI was working. Try again.')
  const { blocks, dropped } = applyRearrange(doc, page, reply)
  return propose(page, { ...page, blocks }, dropped)
}

/** Apply a proposal as ONE editor step (one Undo). Returns false when the page changed since it was made, or when it would cut a box. */
export function applyProposal(p: TidyProposal): boolean {
  const { doc, apply } = useEditorStore.getState()
  const page = doc?.pages.find((x) => x.id === p.pageId)
  if (!doc || page !== p.base || p.blocked || p.problems.length > 0) return false
  apply((d) => ({ ...d, pages: d.pages.map((x) => (x.id === p.pageId ? { ...x, blocks: p.blocks } : x)) }))
  return true
}
