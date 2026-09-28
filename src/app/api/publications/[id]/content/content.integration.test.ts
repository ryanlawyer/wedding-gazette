import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from '@/data/prisma'
import { createPublication } from '@/data/publicationRepo'
import type { Article, ContentMap } from '@/domain/content'
import { GET } from './route'
import { POST } from './[type]/route'
import { DELETE, PATCH } from './[type]/[contentId]/route'

let pub = ''
beforeAll(async () => { pub = (await createPublication({ title: 'Content API' })).id })
afterAll(async () => { await prisma.publication.delete({ where: { id: pub } }) })

const body = (method: string, data: unknown) => new Request('http://x', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })

describe('content API', () => {
  it('creates, lists, patches, and deletes an article', async () => {
    const created = await POST(body('POST', { sectionKind: 'front-page-lead', headline: 'Local Man Proposes' }), { params: Promise.resolve({ id: pub, type: 'article' }) })
    expect(created.status).toBe(201)
    const article = ((await created.json()) as { data: Article }).data

    const patched = await PATCH(body('PATCH', { body: 'They met at a party.' }), { params: Promise.resolve({ id: pub, type: 'article', contentId: article.id }) })
    expect(((await patched.json()) as { data: Article }).data.body).toBe('They met at a party.')

    const list = ((await (await GET(new Request('http://x'), { params: Promise.resolve({ id: pub }) })).json()) as { data: ContentMap }).data
    expect(list.articles[article.id].headline).toBe('Local Man Proposes')

    const del = await DELETE(new Request('http://x', { method: 'DELETE' }), { params: Promise.resolve({ id: pub, type: 'article', contentId: article.id }) })
    expect(del.status).toBe(200)
  })

  it('rejects bad input, unknown types, and missing items', async () => {
    expect((await POST(body('POST', { sectionKind: 'gossip' }), { params: Promise.resolve({ id: pub, type: 'article' }) })).status).toBe(400)
    expect((await POST(body('POST', {}), { params: Promise.resolve({ id: pub, type: 'banana' }) })).status).toBe(400)
    expect((await PATCH(body('PATCH', { headline: 'x' }), { params: Promise.resolve({ id: pub, type: 'article', contentId: 'nope' }) })).status).toBe(404)
  })
})
