import { z } from 'zod'
import { emptyContentMap, withContent, type AnyContent } from '@/domain/content'
import type { Page, PublicationDoc, ContentType } from '@/domain/types'
import { deleteContent } from '@/data/contentRepo'
import { ConflictError, getDoc, getRevision, saveDoc } from '@/data/publicationRepo'
import { contentView } from '../projection'
import { ToolError } from './define'

export const paperIdArg = z.string().min(1).max(100).describe('A paper id from list_papers')
export const pageIndexArg = z.number().int().min(0).max(999).describe('Page index from get_paper (0 is the first page)')

export const NOT_FOUND = 'No paper with that id. Use list_papers to see the ids.'
const CHANGED = 'The paper was changed somewhere else (the desk or another session) while this ran, so nothing was saved. Call get_paper to see the latest version, then try again.'

/** Throws a ToolError when the paper does not exist. */
export async function requirePaper(paperId: string): Promise<PublicationDoc> {
  const doc = await getDoc(paperId)
  if (!doc) throw new ToolError(NOT_FOUND)
  return doc
}

export function pageAt(doc: PublicationDoc, pageIndex: number): Page {
  const page = doc.pages[pageIndex]
  if (!page) throw new ToolError(`This paper has ${doc.pages.length} pages (index 0 to ${doc.pages.length - 1}); there is no page ${pageIndex}.`)
  return page
}

/** Content a tool created before its save; removed again if the save does not happen. */
export interface Created { type: ContentType; id: string }

export const pageList = (doc: PublicationDoc) =>
  doc.pages.map((p) => ({ index: p.index, name: p.name ?? null, boxCount: p.blocks.length }))

/**
 * Load, change, save with the revision check: the one way a tool writes a page or box.
 * The revision is read BEFORE the document, so a save that lands in between makes ours conflict instead of overwriting it.
 * `change` may take a while (an AI call); anything saved meanwhile also conflicts.
 */
export async function editPaper<R extends object>(
  paperId: string,
  change: (doc: PublicationDoc) => Promise<{ doc: PublicationDoc; result: R; created?: Created[] }>,
): Promise<R & { revision: number }> {
  const revision = await getRevision(paperId)
  const doc = await getDoc(paperId)
  if (revision === null || !doc) throw new ToolError(NOT_FOUND)
  const next = await change(doc)
  try {
    return { ...next.result, revision: await saveDoc(next.doc, revision) }
  } catch (err) {
    // Nothing was saved, so drop the empty items this call made (best effort) instead of leaving them orphaned.
    await Promise.all((next.created ?? []).map((c) => deleteContent(paperId, c.type, c.id).catch(() => false)))
    if (err instanceof ConflictError) throw new ToolError(CHANGED)
    throw err
  }
}

/** One content item in the shape get_content shows (no transcripts, keys or prompts). */
export function itemView(type: ContentType, item: AnyContent): unknown {
  const view = contentView(withContent(emptyContentMap(), type, item as never), new Set(), type)
  return Object.values(view)[0]?.[0]
}
