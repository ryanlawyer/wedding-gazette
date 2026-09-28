import { afterAll, describe, expect, it } from 'vitest'
import { prisma } from '@/data/prisma'
import { addBlock, newBlock } from '@/domain/doc'
import type { PublicationDoc } from '@/domain/types'
import { GET as listGet, POST as createPost } from './route'
import { GET as docGet, PUT as docPut } from './[id]/doc/route'

const created: string[] = []
afterAll(async () => { await prisma.publication.deleteMany({ where: { id: { in: created } } }) })

const json = (body: unknown) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
const ctx = (id: string) => ({ params: Promise.resolve({ id }) })
const put = (id: string, body: unknown) =>
  docPut(new Request(`http://x/api/publications/${id}/doc`, { ...json(body), method: 'PUT' }), ctx(id))

describe('publications API', () => {
  it('creates a paper, lists it, and rejects a blank title', async () => {
    const res = await createPost(new Request('http://x/api/publications', json({ title: 'API Paper' })))
    expect(res.status).toBe(201)
    const body = (await res.json()) as { data: PublicationDoc }
    created.push(body.data.id)
    const list = (await (await listGet()).json()) as { data: { id: string }[] }
    expect(list.data.some((p) => p.id === body.data.id)).toBe(true)
    expect((await createPost(new Request('http://x/api/publications', json({ title: '  ' })))).status).toBe(400)
  })

  it('saves a valid doc and reads it back; rejects mismatched ids, invalid docs, and unknown ids', async () => {
    const res = await createPost(new Request('http://x/api/publications', json({ title: 'Save Paper' })))
    const doc = ((await res.json()) as { data: PublicationDoc }).data
    created.push(doc.id)
    const edited = addBlock(doc, doc.pages[0].id, newBlock('headline', { xIn: -1 }))

    expect((await put(doc.id, edited)).status).toBe(200)
    const back = (await (await docGet(new Request('http://x'), ctx(doc.id))).json()) as { data: PublicationDoc }
    expect(back.data).toEqual(edited)

    expect((await put('someone-else', edited)).status).toBe(400)
    expect((await put(doc.id, { ...edited, pages: [] })).status).toBe(400)
    expect((await put('missing-id', { ...edited, id: 'missing-id' })).status).toBe(404)
    expect((await docGet(new Request('http://x'), ctx('missing-id'))).status).toBe(404)
  })

  it('creates a paper from onboarding with facts, look, and a laid-out front page', async () => {
    const res = await createPost(new Request('http://x/api/publications', json({
      title: 'Ryan & Nicole', mastheadText: 'The Daily Vow', preset: 'weekly-1950', frontPage: true,
      brief: { couple: 'Ryan and Nicole', weddingDate: 'June 6', town: 'Asheville, N.C.' },
    })))
    expect(res.status).toBe(201)
    const doc = ((await res.json()) as { data: PublicationDoc }).data
    created.push(doc.id)
    expect(doc).toMatchObject({ mastheadText: 'The Daily Vow', brief: { couple: 'Ryan and Nicole' }, theme: { preset: 'weekly-1950' } })
    expect(doc.pages[0].blocks.length).toBe(8)
    expect(doc.pages[0].blocks.some((b) => b.content.type === 'ref')).toBe(true)
  })

  it('rejects a save from a stale tab with 409', async () => {
    const doc = ((await (await createPost(new Request('http://x', json({ title: 'Two Tabs' })))).json()) as { data: PublicationDoc }).data
    created.push(doc.id)
    const putRev = (body: unknown, rev: number) => docPut(new Request('http://x', {
      method: 'PUT', headers: { 'content-type': 'application/json', 'x-base-revision': String(rev) }, body: JSON.stringify(body),
    }), ctx(doc.id))
    const first = await putRev(doc, 0)
    expect(first.status).toBe(200)
    expect(((await first.json()) as { data: { revision: number } }).data.revision).toBe(1)
    expect((await putRev(doc, 0)).status).toBe(409)
    expect((await putRev(doc, 1)).status).toBe(200)
  })

  it('refuses page ids that belong to another paper', async () => {
    const a = ((await (await createPost(new Request('http://x', json({ title: 'Paper A' })))).json()) as { data: PublicationDoc }).data
    const b = ((await (await createPost(new Request('http://x', json({ title: 'Paper B' })))).json()) as { data: PublicationDoc }).data
    created.push(a.id, b.id)
    const hijack = { ...b, pages: [...b.pages, { ...a.pages[0], index: b.pages.length }] }
    expect((await put(b.id, hijack)).status).toBe(400)
    const aBack = (await (await docGet(new Request('http://x'), ctx(a.id))).json()) as { data: PublicationDoc }
    expect(aBack.data.pages).toHaveLength(4)
  })
})
