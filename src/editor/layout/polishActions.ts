'use client'

import { resolveRef, type ContentMap } from '@/domain/content'
import type { Block, Page } from '@/domain/types'
import { applyPolish } from '@/layout/vision/apply'
import type { CritiqueResult, PageContext } from '@/layout/vision/schemas'
import { FONT_KEY, validateIssues, type PolishIssue } from '@/layout/vision/validate'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { fitNote, fitStories } from './fitStories'
import { callLayout } from './layoutClient'

const SAVE_WAIT_MS = 20_000

/** A few words that say what a block holds, so the model can tell blocks of one kind apart. */
function blockLabel(block: Block, content: ContentMap): string | undefined {
  if (block.content.type === 'text') return block.content.text.slice(0, 80)
  const item = resolveRef(content, block)
  if (!item) return undefined
  const text = 'headline' in item ? item.headline : 'caption' in item ? item.caption : ''
  return text ? text.slice(0, 80) : undefined
}

export function pageContext(doc: { pageWidthIn: number; pageHeightIn: number; safeIn: number }, page: Page, content: ContentMap): PageContext {
  return {
    pageWidthIn: doc.pageWidthIn, pageHeightIn: doc.pageHeightIn, safeIn: doc.safeIn,
    blocks: page.blocks.map((b) => {
      const fontKey = FONT_KEY[b.kind]
      return { id: b.id, kind: b.kind, xIn: b.xIn, yIn: b.yIn, wIn: b.wIn, hIn: b.hIn, label: blockLabel(b, content), fontPt: fontKey && b.style[fontKey] !== undefined ? Number(b.style[fontKey]) : undefined }
    }),
  }
}

/** The screenshot is taken from the saved paper, so wait until the document and every story edit have reached the server. */
async function waitUntilSaved(): Promise<void> {
  await useContentStore.getState().flush()
  const deadline = Date.now() + SAVE_WAIT_MS
  for (;;) {
    const { dirty, saveState } = useEditorStore.getState()
    const content = useContentStore.getState()
    if (!dirty && saveState !== 'saving' && !content.hasPending()) return
    if (saveState === 'error' || saveState === 'conflict' || saveState === 'unauthorized' || content.status === 'error' || Date.now() > deadline) {
      throw new Error("Your latest changes haven't saved yet. Wait for Saved in the toolbar, then try again.")
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}

/** The kept issues, and the page they were found on (the dialog may outlive the current page). */
export interface PolishResult { pageId: string; issues: PolishIssue[]; dropped: number }

/** Screenshot the current page, ask the vision model, and keep only the issues the validator accepts. */
export async function requestPolish(): Promise<PolishResult> {
  const pageId = useEditorStore.getState().currentPageId
  if (!pageId) throw new Error('Open a page first.')
  await waitUntilSaved()
  // Read the page only after saving, so the screenshot and the block list describe the same page.
  const { doc } = useEditorStore.getState()
  const page = doc?.pages.find((p) => p.id === pageId)
  if (!doc || !page) throw new Error('Open a page first.')
  if (page.blocks.length === 0) throw new Error('Put something on the page first.')
  const raw = await callLayout<CritiqueResult>('polish', {
    publicationId: doc.id, pageNumber: page.index + 1, context: pageContext(doc, page, useContentStore.getState().content),
  })
  // Validate against the latest page: the editor may have changed while the model was looking.
  const latest = useEditorStore.getState().doc
  const latestPage = latest?.pages.find((p) => p.id === page.id)
  if (!latest || !latestPage) throw new Error('The page changed. Try again.')
  return { pageId: page.id, ...validateIssues(latest, latestPage, raw.issues) }
}

/**
 * Apply the chosen issues. The chosen set is re-checked together first, then move, resize, font size and swap
 * fixes go in as ONE editor step (one Undo). Trims run after with the story assistant's rewrite and, like the
 * Fit button, sit outside that step.
 */
export async function applySelectedPolish(pageId: string, selected: PolishIssue[]): Promise<string> {
  const { doc, apply } = useEditorStore.getState()
  const page = doc?.pages.find((p) => p.id === pageId)
  if (!doc || !page) return ''
  const { issues } = validateIssues(doc, page, selected)
  const layoutFixes = issues.filter((i) => i.fix.kind !== 'trim')
  // A trim is about a story, not a box: note which article each one names now, since a swap may move it.
  const trimmed = issues.filter((i) => i.fix.kind === 'trim').flatMap((i) => {
    const held = page.blocks.find((b) => b.id === i.blockId)?.content
    return held?.type === 'ref' ? [held.contentId] : []
  })
  if (layoutFixes.length) apply((d) => applyPolish(d, pageId, layoutFixes))
  const after = useEditorStore.getState().doc?.pages.find((p) => p.id === pageId)
  const trimBlocks = (after?.blocks ?? []).filter((b) => b.content.type === 'ref' && trimmed.includes(b.content.contentId)).map((b) => b.id)
  const failed = await fitStories(trimBlocks)
  const skipped = selected.length - issues.length
  return [
    `Applied ${issues.length} ${issues.length === 1 ? 'fix' : 'fixes'}.`,
    skipped > 0 ? `${skipped} no longer fit the page and ${skipped === 1 ? 'was' : 'were'} skipped.` : '',
    fitNote(failed),
  ].filter(Boolean).join(' ')
}
