import { beforeEach, describe, expect, it } from 'vitest'
import { emptyContentMap, withContent, type Ad, type Article, type ContentMap, type Photo } from '@/domain/content'
import { createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import type { Block, PublicationDoc } from '@/domain/types'
import { useEditorStore } from '@/editor/store'
import { applyAssignments } from './applyAssignments'
import { validateFill } from './fillValidator'
import { articlesToCreate, buildPlanDoc } from './planBuild'
import { validatePlan } from './planValidator'

const article = (id: string): Article => ({
  id, publicationId: 'p', sectionKind: 'profile', headline: id, deck: '', byline: '', dateline: '', body: 'words', pullQuote: null, status: 'draft', aiTranscript: [],
})
const photo = (id: string): Photo => ({
  id, publicationId: 'p', originalKey: 'k', mime: 'image/jpeg', widthPx: 10, heightPx: 10, caption: '', credit: '', variants: {}, treatment: 'halftone',
})

const ad = (id: string): Ad => ({ id, publicationId: 'p', adKind: 'display', headline: id, body: '', imagePhotoId: null, style: {} })

const content: ContentMap =['a1', 'a2'].reduce((c, id) => withContent(c, 'article', article(id)), withContent(emptyContentMap(), 'photo', photo('p1')))

const block = (id: string, kind: Block['kind']): Block => ({ ...newBlock(kind), id })

function paperWith(page1: Block[], page2: Block[] = []): PublicationDoc {
  const doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  return { ...doc, pages: doc.pages.map((p, i) => (i === 0 ? { ...p, blocks: page1 } : i === 1 ? { ...p, blocks: page2 } : p)) }
}

beforeEach(() => useEditorStore.getState().load(paperWith([])))

describe('fill validator', () => {
  it('keeps a good assignment and drops a kind mismatch, a block from another page, and a reused item', () => {
    const doc = paperWith(
      [block('story1', 'story'), block('photo1', 'photo'), block('story2', 'story')],
      [block('other', 'story')],
    )
    const kept = validateFill(doc.pages[0], content, [
      { blockId: 'story1', contentType: 'article', contentId: 'a1' }, // good
      { blockId: 'photo1', contentType: 'article', contentId: 'a2' }, // a photo box does not render an article
      { blockId: 'other', contentType: 'article', contentId: 'a2' }, // block is on another page
      { blockId: 'story2', contentType: 'article', contentId: 'a1' }, // a1 already used
      { blockId: 'photo1', contentType: 'photo', contentId: 'p1' }, // good
    ])
    expect(kept).toEqual([
      { blockId: 'story1', contentType: 'article', contentId: 'a1' },
      { blockId: 'photo1', contentType: 'photo', contentId: 'p1' },
    ])
  })
})

describe('plan validator', () => {
  const page = { templateId: 'front-page', sections: ['profile'] }
  it('accepts an 8-page plan and rejects a 6-page plan and an unknown template', () => {
    expect(validatePlan({ pages: Array(8).fill(page) }).ok).toBe(true)
    expect(validatePlan({ pages: Array(6).fill(page) }).ok).toBe(false)
    expect(validatePlan({ pages: [{ templateId: 'nope', sections: [] }, ...Array(3).fill(page)] }).ok).toBe(false)
  })
  it('trims a page to the story boxes its template has, so the preview matches the result', () => {
    const r = validatePlan({ pages: Array(4).fill({ templateId: 'puzzles', sections: ['profile', 'editorial', 'weather'] }) })
    expect(r.ok && r.pages[0].sections).toEqual(['profile'])
    const bare = validatePlan({ pages: Array(4).fill({ templateId: 'puzzles', sections: [] }) })
    expect(bare.ok && bare.pages[0].sections).toEqual(['sports-recap']) // an omitted box shows the template's default
  })
})

describe('applying is one undo step', () => {
  it('a fill applies as one step and undo restores the previous doc', () => {
    const before = paperWith([block('story1', 'story'), block('photo1', 'photo')])
    useEditorStore.getState().load(before)
    const kept = validateFill(before.pages[0], content, [
      { blockId: 'story1', contentType: 'article', contentId: 'a1' },
      { blockId: 'photo1', contentType: 'photo', contentId: 'p1' },
    ])
    useEditorStore.getState().apply((d) => applyAssignments(d, before.pages[0].id, kept))
    const s = useEditorStore.getState()
    expect(s.past).toHaveLength(1)
    expect(s.doc!.pages[0].blocks.map((b) => b.content.type)).toEqual(['ref', 'ref'])
    s.undo()
    expect(useEditorStore.getState().doc).toBe(before)
  })

  it('a plan fills every box of one kind on a page with a different item', () => {
    const ads = ['ad1', 'ad2', 'ad3', 'ad4'].reduce((c, id) => withContent(c, 'ad', ad(id)), content)
    const check = validatePlan({ pages: Array(4).fill({ templateId: 'classifieds', sections: [] }) })
    if (!check.ok) throw new Error(check.error)
    const doc = buildPlanDoc(paperWith([]), check.pages, ads, sequentialIds('n'))
    const adRefs = doc.pages[0].blocks.flatMap((b) => (b.kind === 'ad' && b.content.type === 'ref' ? [b.content.contentId] : []))
    expect([...adRefs].sort()).toEqual(['ad1', 'ad2', 'ad3', 'ad4']) // the classifieds page has 4 ad boxes
  })

  it('a plan replaces the pages, fills them, and undo brings the old pages back', () => {
    const before = paperWith([block('keep-me', 'story')])
    useEditorStore.getState().load(before)
    const check = validatePlan({ pages: [
      { templateId: 'front-page', sections: ['front-page-lead'] },
      { templateId: 'society-page', sections: [] },
      { templateId: 'extras', sections: [] },
      { templateId: 'puzzles', sections: [] },
    ] })
    if (!check.ok) throw new Error(check.error)
    // Create the missing articles the way the editor does, then build.
    let full = content
    articlesToCreate(check.pages, content).forEach((kind, i) => { full = withContent(full, 'article', { ...article(`new${i}`), sectionKind: kind }) })
    useEditorStore.getState().apply((d) => buildPlanDoc(d, check.pages, full, sequentialIds('n')))

    const s = useEditorStore.getState()
    expect(s.past).toHaveLength(1)
    expect(s.doc!.pages).toHaveLength(4)
    const stories = s.doc!.pages.flatMap((p) => p.blocks).filter((b) => b.kind === 'story')
    expect(stories.length).toBeGreaterThan(0)
    expect(stories.every((b) => b.content.type === 'ref')).toBe(true)
    const refs = s.doc!.pages.flatMap((p) => p.blocks).flatMap((b) => (b.content.type === 'ref' ? [b.content.contentId] : []))
    expect(new Set(refs).size).toBe(refs.length) // no content item used twice
    expect(refs).toEqual(expect.arrayContaining(['a1', 'a2'])) // existing stories are reused, not orphaned
    s.undo()
    expect(useEditorStore.getState().doc).toBe(before)
  })
})
