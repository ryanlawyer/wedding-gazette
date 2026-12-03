import { describe, expect, it } from 'vitest'
import { emptyContentMap, type Photo } from '@/domain/content'
import { addBlock, addPage, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { newInlinePhoto, withInlinePhotos } from '@/domain/inlinePhoto'
import { preflight } from './preflight'

const photo: Photo = { id: 'p1', publicationId: 'x', originalKey: 'k', mime: 'image/jpeg', widthPx: 600, heightPx: 400, caption: '', credit: '', variants: {}, treatment: 'halftone' }

describe('preflight', () => {
  it('passes a clean 4-page paper with a masthead', () => {
    const doc = addBlock(createDoc({ slug: 's', title: 'T' }, sequentialIds()), 'id-1', newBlock('masthead', { xIn: 0.5, yIn: 0.5, wIn: 10, hIn: 2 }))
    expect(preflight(doc, emptyContentMap(), 0)).toEqual([])
  })
  it('flags page count, missing masthead, low-resolution photos, off-page blocks, and overflowing stories', () => {
    let doc = addPage(createDoc({ slug: 's', title: 'T' }, sequentialIds()))
    doc = addBlock(doc, 'id-1', newBlock('photo', { xIn: 1, yIn: 1, wIn: 6, hIn: 4, content: { type: 'ref', contentType: 'photo', contentId: 'p1' } }))
    doc = addBlock(doc, 'id-2', newBlock('ad', { xIn: 10.5, yIn: 1, wIn: 2, hIn: 2 }))
    const findings = preflight(doc, { ...emptyContentMap(), photos: { p1: photo } }, 2)
    const messages = findings.map((f) => f.message).join('\n')
    expect(findings.find((f) => f.severity === 'error')?.message).toMatch(/multiple of 4/)
    expect(messages).toMatch(/masthead/i)
    expect(messages).toMatch(/100 dpi/)
    expect(messages).toMatch(/past the edge/)
    expect(messages).toMatch(/2 stories/)
  })
  it('flags a low-resolution picture inside a story at its column width', () => {
    const style = { columns: 2, inlinePhotoId: 'p1', inlinePhotoWidth: 100 }
    const doc = addBlock(createDoc({ slug: 's', title: 'T' }, sequentialIds()), 'id-1', newBlock('story', { xIn: 0.5, yIn: 3, wIn: 10, hIn: 6, style }))
    const messages = preflight(doc, { ...emptyContentMap(), photos: { p1: photo } }, 0).map((f) => f.message)
    expect(messages.find((m) => m.startsWith('A picture in a story'))).toMatch(/is only 12\d dpi and will print blurry/)
  })
  it('measures a story picture at the size it prints after scaling down to fit the box', () => {
    const tall: Photo = { ...photo, widthPx: 600, heightPx: 1200 }
    const style = withInlinePhotos({ columns: 2 }, [{ ...newInlinePhoto('p1'), widthPct: 100 }])
    const doc = addBlock(createDoc({ slug: 's', title: 'T' }, sequentialIds()), 'id-1', newBlock('story', { xIn: 0.5, yIn: 3, wIn: 10, hIn: 2, style }))
    const messages = preflight(doc, { ...emptyContentMap(), photos: { p1: tall } }, 0).map((f) => f.message)
    expect(messages.some((m) => m.startsWith('A picture in a story'))).toBe(false)
  })
  it('flags each low-resolution picture of a story that holds several', () => {
    const style = withInlinePhotos({ columns: 2 }, [{ ...newInlinePhoto('p1'), widthPct: 100 }, { ...newInlinePhoto('p1', 2), widthPct: 100 }])
    const doc = addBlock(createDoc({ slug: 's', title: 'T' }, sequentialIds()), 'id-1', newBlock('story', { xIn: 0.5, yIn: 3, wIn: 10, hIn: 6, style }))
    const messages = preflight(doc, { ...emptyContentMap(), photos: { p1: photo } }, 0).map((f) => f.message)
    expect(messages.filter((m) => m.startsWith('A picture in a story'))).toHaveLength(2)
  })
})
