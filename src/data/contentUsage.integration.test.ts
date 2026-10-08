import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DELETE } from '@/app/api/publications/[id]/content/[type]/[contentId]/route'
import { addBlock, addPage, newBlock } from '@/domain/doc'
import type { ContentType } from '@/domain/types'
import { createContent, createPhotoRecord, listContent } from './contentRepo'
import { prisma } from './prisma'
import { createPublication, getDoc, saveDoc } from './publicationRepo'

let pub = ''
beforeAll(async () => { pub = (await createPublication({ title: 'Delete guard' })).id })
afterAll(async () => { await prisma.publication.delete({ where: { id: pub } }) })

const del = (type: ContentType, contentId: string) =>
  DELETE(new Request('http://x', { method: 'DELETE' }), { params: Promise.resolve({ id: pub, type, contentId }) })

const photo = () => createPhotoRecord(pub, { originalKey: `${pub}/p/original.jpg`, mime: 'image/jpeg', widthPx: 100, heightPx: 100 })

/** Put a ref block for this content on page 2 of the saved paper. */
async function placeOnPageTwo(contentType: ContentType, contentId: string, kind: 'photo' | 'story') {
  const doc = await getDoc(pub)
  const withPages = doc!.pages.length >= 2 ? doc! : addPage(doc!)
  const block = newBlock(kind, { content: { type: 'ref', contentType, contentId } })
  await saveDoc(addBlock(withPages, withPages.pages[1].id, block))
}

describe('DELETE content guard', () => {
  it('refuses a photo placed in a box, naming the page', async () => {
    const p = await photo()
    await placeOnPageTwo('photo', p.id, 'photo')
    const res = await del('photo', p.id)
    expect(res.status).toBe(409)
    expect(((await res.json()) as { error: string }).error).toBe('That photo is used on page 2. Remove it from the page first.')
    expect((await listContent(pub)).photos[p.id]).toBeDefined()
  })

  it('refuses a photo used as an ad image', async () => {
    const p = await photo()
    await createContent(pub, 'ad', { adKind: 'display', headline: 'The Corner Bar', imagePhotoId: p.id })
    expect((await del('photo', p.id)).status).toBe(409)
    expect((await listContent(pub)).photos[p.id]).toBeDefined()
  })

  it('refuses a placed article', async () => {
    const a = await createContent(pub, 'article', { sectionKind: 'profile', headline: 'Meet the Best Man' })
    await placeOnPageTwo('article', a.id, 'story')
    expect((await del('article', a.id)).status).toBe(409)
    expect((await listContent(pub)).articles[a.id]).toBeDefined()
  })

  it('deletes an unused photo', async () => {
    const p = await photo()
    expect((await del('photo', p.id)).status).toBe(200)
    expect((await listContent(pub)).photos[p.id]).toBeUndefined()
  })
})
