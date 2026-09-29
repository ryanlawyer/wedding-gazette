'use client'

import type { TemplateBlock } from '@/domain/templates'
import { applyArrangement } from '@/layout/applyArrangement'
import { validateArrangements } from '@/layout/layoutsValidator'
import type { GenerateResult } from '@/layout/schemas'
import { useEditorStore } from '../store'
import { callLayout } from './layoutClient'

/** Ask the writing model for new arrangements of the current page and keep the ones the validator accepts. */
export async function requestLayouts(): Promise<TemplateBlock[][]> {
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
  return layouts
}

/** Replace the current page's blocks with the arrangement, carrying its content over, as one undo step. */
export function applyLayoutToCurrentPage(arrangement: TemplateBlock[]): void {
  const { currentPageId, apply } = useEditorStore.getState()
  if (currentPageId) apply((d) => applyArrangement(d, currentPageId, arrangement))
}
