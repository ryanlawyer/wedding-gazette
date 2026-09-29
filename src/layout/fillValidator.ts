import { getContent, type ContentMap } from '@/domain/content'
import type { ContentType, Page } from '@/domain/types'
import { fillsType } from './kinds'

/** A validated placement of one content item into one block. */
export interface Assignment {
  blockId: string
  contentType: ContentType
  contentId: string
}

/** A proposal straight from the model, before validation. */
export interface RawAssignment {
  blockId: string
  contentType: string
  contentId: string
}

/**
 * Keep only the assignments that are safe to apply to `page`. An assignment is kept when the block is a
 * placeholder on this page, the content item exists, the block's kind renders that content type, and no
 * block or content item is used twice. `used` carries content ids already placed elsewhere (e.g. earlier
 * pages of a whole-paper plan) and is extended with the ids kept here.
 */
export function validateFill(
  page: Page,
  content: ContentMap,
  proposal: RawAssignment[],
  used: Set<string> = new Set(),
): Assignment[] {
  const kept: Assignment[] = []
  const filledBlocks = new Set<string>()
  for (const a of proposal) {
    const block = page.blocks.find((b) => b.id === a.blockId)
    if (!block || block.content.type !== 'placeholder') continue
    if (filledBlocks.has(a.blockId)) continue
    if (!fillsType(block.kind, a.contentType)) continue
    const type = a.contentType as ContentType
    if (used.has(a.contentId)) continue
    if (!getContent(content, type, a.contentId)) continue
    kept.push({ blockId: a.blockId, contentType: type, contentId: a.contentId })
    filledBlocks.add(a.blockId)
    used.add(a.contentId)
  }
  return kept
}
