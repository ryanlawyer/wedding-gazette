'use client'

import { applyAssignments } from '@/layout/applyAssignments'
import { validateFill, type RawAssignment } from '@/layout/fillValidator'
import { BLOCK_CONTENT_TYPE } from '@/layout/kinds'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { fitNote, fitStories } from './fitStories'
import { callLayout, contentItems } from './layoutClient'

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many)

/**
 * Ask the model to fill the current page's empty boxes with content that is not already placed, keep
 * only the assignments the validator accepts, apply them as one undo step, then fit any story that
 * overflows. Returns a one-line note for the editor.
 */
export async function autoFillCurrentPage(): Promise<string> {
  const { doc, currentPageId } = useEditorStore.getState()
  const page = doc?.pages.find((p) => p.id === currentPageId)
  if (!doc || !page) return ''
  const boxes = page.blocks
    .filter((b) => b.content.type === 'placeholder' && BLOCK_CONTENT_TYPE[b.kind])
    .map((b) => ({ blockId: b.id, kind: b.kind }))
  if (boxes.length === 0) return 'No empty boxes on this page.'

  const placed = new Set(doc.pages.flatMap((p) => p.blocks).flatMap((b) => (b.content.type === 'ref' ? [b.content.contentId] : [])))
  const items = contentItems(useContentStore.getState().content, placed)
  if (items.length === 0) return 'Nothing left to place. Add stories, photos, or ads first.'

  const { assignments } = await callLayout<{ assignments: RawAssignment[] }>('fill', { brief: doc.brief, content: items, boxes })

  // Validate against the latest doc: the editor may have changed while the model was thinking.
  const latest = useEditorStore.getState()
  const latestPage = latest.doc?.pages.find((p) => p.id === page.id)
  if (!latestPage) return ''
  const placedNow = new Set(latest.doc!.pages.flatMap((p) => p.blocks).flatMap((b) => (b.content.type === 'ref' ? [b.content.contentId] : [])))
  const kept = validateFill(latestPage, useContentStore.getState().content, assignments, placedNow)
  if (kept.length) latest.apply((d) => applyAssignments(d, page.id, kept))

  const skipped = assignments.length - kept.length
  const note = [
    `Placed ${kept.length} ${plural(kept.length, 'item', 'items')}.`,
    skipped > 0 ? `${skipped} ${plural(skipped, "suggestion didn't fit and was skipped", "suggestions didn't fit and were skipped")}.` : '',
  ].filter(Boolean).join(' ')
  const failed = await fitStories(kept.filter((a) => a.contentType === 'article').map((a) => a.blockId))
  return [note, fitNote(failed)].filter(Boolean).join(' ')
}
