import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createContent, createPhotoRecord } from '@/data/contentRepo'
import { prisma } from '@/data/prisma'
import { createPublication, saveDoc } from '@/data/publicationRepo'
import { addBlock, newBlock, renamePage } from '@/domain/doc'
import { handleMcp } from './endpoint'
import { baseEnv, getAccessToken, mcpPost, rpc } from './testSupport'

const fake = vi.hoisted(() => ({ env: {} as Record<string, unknown> }))
vi.mock('@/config/env', () => ({ env: () => fake.env }))

let paperId = ''
let token = ''

/** Call a tool through the real endpoint and return its parsed JSON result. */
async function callTool(name: string, args: Record<string, unknown> = {}) {
  const res = await handleMcp(mcpPost(token, rpc('tools/call', { name, arguments: args })))
  expect(res.status).toBe(200)
  const { result } = await res.json()
  return { isError: Boolean(result.isError), text: result.content[0].text as string }
}

beforeAll(async () => {
  fake.env = { ...baseEnv }
  token = await getAccessToken('198.51.100.9')
  const created = await createPublication({ title: 'Connector Paper' })
  paperId = created.id
  const article = await createContent(paperId, 'article', { sectionKind: 'editorial', headline: 'Placed Story', body: 'Words.' })
  await createContent(paperId, 'article', { sectionKind: 'editorial', headline: 'Spare Story', body: 'More words.' })
  await createPhotoRecord(paperId, {
    originalKey: 'SECRET-KEY.jpg', mime: 'image/jpeg', widthPx: 800, heightPx: 600, variants: { thumb: 'SECRET-VARIANT' },
    source: 'generated', prompt: 'SECRET-PROMPT',
  })
  let doc = renamePage(created, created.pages[0].id, 'Front')
  doc = addBlock(doc, doc.pages[0].id, newBlock('story', { content: { type: 'ref', contentType: 'article', contentId: article.id } }))
  await saveDoc(doc)
})

afterAll(async () => {
  await prisma.publication.delete({ where: { id: paperId } })
})

describe('Claude connector (sign-in, then read tools)', () => {
  it('lists papers after the full OAuth flow', async () => {
    const { isError, text } = await callTool('list_papers')
    expect(isError).toBe(false)
    const mine = JSON.parse(text).papers.find((p: { id: string }) => p.id === paperId)
    expect(mine).toMatchObject({ title: 'Connector Paper', pageCount: 4, era: expect.any(String), updatedAt: expect.any(String) })
  })

  it('get_paper returns page names and boxes with content refs', async () => {
    const { text } = await callTool('get_paper', { paperId })
    const paper = JSON.parse(text)
    expect(paper.pages[0].name).toBe('Front')
    expect(paper.pages[1].name).toBeNull()
    expect(paper.revision).toBeGreaterThan(0)
    expect(paper.theme.preset).toBeTruthy()
    const box = paper.pages[0].boxes.find((b: { kind: string }) => b.kind === 'story')
    expect(box).toMatchObject({ locked: false, rotationDeg: 0, content: { type: 'ref', contentType: 'article' } })
    expect(typeof box.wIn).toBe('number')
  })

  it('get_content marks placed items and never leaks private fields', async () => {
    const { text } = await callTool('get_content', { paperId })
    const content = JSON.parse(text)
    const byHeadline = Object.fromEntries(content.articles.map((a: { headline: string; placed: boolean }) => [a.headline, a.placed]))
    expect(byHeadline).toEqual({ 'Placed Story': true, 'Spare Story': false })
    expect(content.photos).toHaveLength(1)
    for (const secret of ['SECRET-KEY', 'SECRET-VARIANT', 'SECRET-PROMPT', 'aiTranscript', 'originalKey', 'variants', 'prompt']) {
      expect(text).not.toContain(secret)
    }
    const photosOnly = JSON.parse((await callTool('get_content', { paperId, type: 'photo' })).text)
    expect(Object.keys(photosOnly)).toEqual(['paperId', 'photos'])
  })

  it('reports an unknown paper as a tool error', async () => {
    const { isError, text } = await callTool('get_paper', { paperId: 'does-not-exist' })
    expect(isError).toBe(true)
    expect(text).toContain('list_papers')
  })
})
