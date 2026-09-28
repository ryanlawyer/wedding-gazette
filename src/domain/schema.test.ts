import { describe, expect, it } from 'vitest'
import { createDoc, addBlock, newBlock } from './doc'
import { sequentialIds } from './ids'
import { docSchema } from './schema'

describe('docSchema', () => {
  it('accepts a freshly created doc with a block off the page edge', () => {
    let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    doc = addBlock(doc, doc.pages[0].id, newBlock('story', { xIn: -0.5, content: { type: 'text', text: 'hi' } }, sequentialIds('b')))
    expect(docSchema.safeParse(doc).success).toBe(true)
  })
  it('rejects unknown block kinds and non-positive sizes', () => {
    const doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    const bad = { ...doc, pages: [{ ...doc.pages[0], blocks: [{ ...newBlock('ad', {}, sequentialIds()), kind: 'banner' }] }] }
    expect(docSchema.safeParse(bad).success).toBe(false)
    const tiny = addBlock(doc, doc.pages[0].id, { ...newBlock('ad', {}, sequentialIds()), wIn: 0 })
    expect(docSchema.safeParse(tiny).success).toBe(false)
  })
})
