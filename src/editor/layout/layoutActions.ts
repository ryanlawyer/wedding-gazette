'use client'

import type { TemplateBlock } from '@/domain/templates'
import { applyArrangement } from '@/layout/applyArrangement'
import { validateArrangements } from '@/layout/layoutsValidator'
import type { GenerateResult } from '@/layout/schemas'
import { useEditorStore } from '../store'
import { callLayout } from './layoutClient'

/** Ask the writing model for new arrangements of the current page and keep the ones the validator accepts. */
export interface Suggestions { pageId: string; layouts: TemplateBlock[][] }

export async function requestLayouts(): Promise<Suggestions> {
  const { doc, currentPageId } = useEditorStore.getState()
  const page = doc?.pages.find((p) => p.id === currentPageId)
  if (!doc || !page) throw new Error('Open a page first.')
  if (page.blocks.length === 0) throw new Error('Put something on the page first.')
  const reading = [...page.blocks].sort((a, b) => a.yIn - b.yIn || a.xIn - b.xIn)
  const raw = await callLayout<GenerateResult>('generate', {
    era: doc.theme.preset, pageWidthIn: doc.pageWidthIn, pageHeightIn: doc.pageHeightIn, safeIn: doc.safeIn, kinds: reading.map((b) => b.kind),
  })
  // Validate against the latest page: the editor may have changed while the model was thinking.
  const latest = useEditorStore.getState().doc
  const latestPage = latest?.pages.find((p) => p.id === page.id)
  if (!latest || !latestPage) throw new Error('The page changed. Try again.')
  const { layouts } = validateArrangements(latest, latestPage, raw)
  if (layouts.length === 0) throw new Error("None of the suggested layouts fit this page. Try again.")
  return { pageId: page.id, layouts }
}

/**
 * Replace the page the suggestions were made for with the arrangement, carrying its content over, as one undo
 * step. The arrangement is checked again against the page as it is now, since it may have changed while the
 * dialog was open. Returns false when it no longer fits.
 */
export function applyLayoutToPage(pageId: string, arrangement: TemplateBlock[]): boolean {
  const { doc, apply } = useEditorStore.getState()
  const page = doc?.pages.find((p) => p.id === pageId)
  if (!doc || !page || validateArrangements(doc, page, { layouts: [{ blocks: arrangement }] }).layouts.length === 0) return false
  apply((d) => applyArrangement(d, pageId, arrangement))
  return true
}
