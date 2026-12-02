import type { AnyContent } from './content'
import { CREATE_SCHEMAS, type CreatableType } from './contentSchema'
import { addBlock, findBlock, removeBlock } from './doc'
import { defaultId, type IdFn } from './ids'
import type { Block, BlockContent, ContentType, PublicationDoc } from './types'
import { roundIn } from './units'

/** The block's size and position kept inside a page of the given size (inches). */
export function clampToPage(block: Block, pageWidthIn: number, pageHeightIn: number): Block {
  const wIn = Math.min(block.wIn, pageWidthIn)
  const hIn = Math.min(block.hIn, pageHeightIn)
  const xIn = Math.max(0, Math.min(block.xIn, pageWidthIn - wIn))
  const yIn = Math.max(0, Math.min(block.yIn, pageHeightIn - hIn))
  return { ...block, wIn: roundIn(wIn), hIn: roundIn(hIn), xIn: roundIn(xIn), yIn: roundIn(yIn) }
}

const hasPage = (doc: PublicationDoc, pageId: string): boolean => doc.pages.some((p) => p.id === pageId)

/**
 * Puts a copy of a box on another page: same position, size and style, on top. `content` replaces the box's
 * content (a ref to a fresh copy of its article, say); without it the copy shows the same content.
 */
export function copyBlockToPage(
  doc: PublicationDoc, blockId: string, pageId: string, content?: BlockContent, id: IdFn = defaultId,
): PublicationDoc {
  const found = findBlock(doc, blockId)
  if (!found || !hasPage(doc, pageId)) return doc
  const copy: Block = { ...found.block, id: id(), style: { ...found.block.style }, content: content ?? found.block.content }
  return addBlock(doc, pageId, clampToPage(copy, doc.pageWidthIn, doc.pageHeightIn))
}

/** Moves a box (and the content it shows) to another page, on top. Moving to its own page changes nothing. */
export function moveBlockToPage(doc: PublicationDoc, blockId: string, pageId: string): PublicationDoc {
  const found = findBlock(doc, blockId)
  if (!found || found.page.id === pageId || !hasPage(doc, pageId)) return doc
  const moved = clampToPage(found.block, doc.pageWidthIn, doc.pageHeightIn)
  return addBlock(removeBlock(doc, blockId), pageId, moved)
}

/** Content types a copy gets its own item of. Photos and the crossword are shared by the copy. */
export const COPYABLE_CONTENT: readonly ContentType[] = ['article', 'ad', 'extra']

/**
 * The create input for an independent copy of an article, ad or extra (every field but the ids),
 * or null when the content is shared instead.
 */
export function copyInputFor(type: ContentType, item: AnyContent): { type: CreatableType; input: Record<string, unknown> } | null {
  if (!COPYABLE_CONTENT.includes(type)) return null
  const creatable = type as CreatableType
  const keys = Object.keys(CREATE_SCHEMAS[creatable].shape)
  const source = item as unknown as Record<string, unknown>
  const input = Object.fromEntries(keys.filter((k) => k in source).map((k) => [k, structuredClone(source[k])]))
  return { type: creatable, input }
}
