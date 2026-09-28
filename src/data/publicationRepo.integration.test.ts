import { describe, expect, it } from 'vitest'
import { addBlock, newBlock, removePage, updateBlock } from '@/domain/doc'
import { prisma } from './prisma'
import { createPublication, getDoc, listPublications, saveDoc } from './publicationRepo'

describe('publicationRepo (needs DATABASE_URL + running db)', () => {
  it('creates, saves a mutated doc, and reads it back identically', async () => {
    const created = await createPublication({ title: 'Integration Paper' })
    expect(created.pages).toHaveLength(4)
    expect(created.slug).toMatch(/^integration-paper-[a-z0-9]{6}$/)

    let doc = addBlock(created, created.pages[0].id, newBlock('story', { content: { type: 'text', text: 'Body' } }))
    doc = addBlock(doc, created.pages[0].id, newBlock('headline'))
    doc = updateBlock(doc, doc.pages[0].blocks[0].id, { xIn: -0.25, rotationDeg: 3 })
    doc = removePage(doc, doc.pages[3].id)
    await saveDoc(doc)
    expect(await getDoc(doc.id)).toEqual(doc)

    const withoutHeadline = { ...doc, pages: doc.pages.map((p, i) => (i === 0 ? { ...p, blocks: p.blocks.slice(0, 1) } : p)) }
    await saveDoc(withoutHeadline)
    expect(await getDoc(doc.id)).toEqual(withoutHeadline)

    const list = await listPublications()
    expect(list.some((p) => p.id === doc.id)).toBe(true)

    await prisma.publication.delete({ where: { id: doc.id } })
  })
  it('returns null for an unknown id', async () => {
    expect(await getDoc('does-not-exist')).toBeNull()
  })
  it('rejects a blank title', async () => {
    await expect(createPublication({ title: '   ' })).rejects.toThrow('Title is required')
  })
})
