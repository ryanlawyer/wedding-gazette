import { CONTENT_COLLECTIONS, type ContentMap, type SectionKind } from '@/domain/content'
import { defaultId, type IdFn } from '@/domain/ids'
import { getTemplate, placeTemplate } from '@/domain/templates'
import type { ContentType, Page, PublicationDoc } from '@/domain/types'
import { applyAssignments } from './applyAssignments'
import { validateFill, type RawAssignment } from './fillValidator'
import { BLOCK_CONTENT_TYPE } from './kinds'
import type { PlanPage } from './planValidator'

/** One fillable box of a planned page: its index in the template and what it takes. */
interface Slot { blockIndex: number; type: ContentType; kind?: SectionKind }

/**
 * The fillable boxes of a planned page. The model's `sections` choose the section of each story box in
 * order (a section is only a label, any story box renders any article); past the end of the list a box
 * keeps the kind its template seeded.
 */
function slotsFor(page: PlanPage): Slot[] {
  const template = getTemplate(page.templateId)
  if (!template) return []
  let stories = 0
  return template.blocks.flatMap((b, blockIndex): Slot[] => {
    const type = BLOCK_CONTENT_TYPE[b.kind]
    if (!type) return []
    if (type !== 'article') return [{ blockIndex, type }]
    const seeded = b.seed && 'sectionKind' in b.seed ? b.seed.sectionKind : undefined
    return [{ blockIndex, type, kind: page.sections[stories++] ?? seeded ?? 'editorial' }]
  })
}

const idsOf = (content: ContentMap, type: ContentType): string[] =>
  Object.keys(content[CONTENT_COLLECTIONS[type]])

interface PooledArticle { id: string; kind: SectionKind }

/** Articles not yet placed, oldest first, so the paper's own stories come before any newly created ones. */
const articlePool = (content: ContentMap): PooledArticle[] =>
  Object.entries(content.articles).map(([id, a]) => ({ id, kind: a.sectionKind }))

/**
 * Take the article for a story box: the first of its section kind, else the oldest unused article of any
 * kind (an existing story is reused, not orphaned), else none.
 */
function takeArticle(pool: PooledArticle[], kind: SectionKind): { id?: string; rest: PooledArticle[] } {
  const i = pool.findIndex((a) => a.kind === kind)
  const at = i >= 0 ? i : 0
  return pool.length ? { id: pool[at].id, rest: [...pool.slice(0, at), ...pool.slice(at + 1)] } : { rest: pool }
}

/**
 * Section kinds of the articles the plan needs that the paper does not have yet (one entry per missing
 * article). Existing articles are reused before anything is created; nothing is ever deleted.
 */
export function articlesToCreate(pages: PlanPage[], content: ContentMap): SectionKind[] {
  let pool = articlePool(content)
  const missing: SectionKind[] = []
  for (const slot of pages.flatMap(slotsFor)) {
    if (slot.type !== 'article' || !slot.kind) continue
    const taken = takeArticle(pool, slot.kind)
    if (taken.id) pool = taken.rest
    else missing.push(slot.kind)
  }
  return missing
}

/**
 * The paper's new pages: one blank page per plan page, laid out from its template, then auto-filled. Every
 * fill goes through `validateFill`, and no content item is used twice across the whole paper. `content`
 * must already hold the articles from `articlesToCreate`. Pure and immutable, so the caller applies the
 * result as one undo step.
 */
export function buildPlanDoc(doc: PublicationDoc, pages: PlanPage[], content: ContentMap, id: IdFn = defaultId): PublicationDoc {
  const blank: Page[] = pages.map((_, index) => ({ id: id(), index, background: 'paper', blocks: [] }))
  let next: PublicationDoc = { ...doc, pages: blank }
  pages.forEach((pp, i) => {
    const template = getTemplate(pp.templateId)
    if (template) next = placeTemplate(next, blank[i].id, template, template.blocks.map(() => null), id)
  })

  let pool = articlePool(content)
  const used = new Set<string>()
  pages.forEach((pp, i) => {
    const page = next.pages[i]
    const claimed = new Set<string>() // `used` only grows after validation, so boxes of one kind on this page claim distinct items here
    const proposal: RawAssignment[] = slotsFor(pp).flatMap((slot): RawAssignment[] => {
      const blockId = page.blocks[slot.blockIndex]?.id
      if (!blockId) return []
      let contentId: string | undefined
      if (slot.type === 'article' && slot.kind) {
        const taken = takeArticle(pool, slot.kind)
        contentId = taken.id
        pool = taken.rest
      } else {
        contentId = idsOf(content, slot.type).find((cid) => !used.has(cid) && !claimed.has(cid))
        if (contentId) claimed.add(contentId)
      }
      return contentId ? [{ blockId, contentType: slot.type, contentId }] : []
    })
    next = applyAssignments(next, page.id, validateFill(page, content, proposal, used))
  })
  return next
}
