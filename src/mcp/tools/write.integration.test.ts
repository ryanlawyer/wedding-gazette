import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { fakeProvider } from '@/ai/fakeProvider'
import type { WritingProvider } from '@/ai/provider'
import { createContent, createPhotoRecord, listContent } from '@/data/contentRepo'
import { prisma } from '@/data/prisma'
import { createPublication, getDoc, getRevision, saveDoc } from '@/data/publicationRepo'
import { processUpload } from '@/photos/process'
import { storage } from '@/photos/storage'
import { callTool as call } from '../toolTestSupport'
import { baseEnv, getAccessToken } from '../testSupport'

const fake = vi.hoisted(() => ({ env: {} as Record<string, unknown>, provider: null as WritingProvider | null }))
vi.mock('@/config/env', () => ({ env: () => fake.env }))
vi.mock('@/ai/getProvider', async () => {
  const { fakeProvider: real } = await import('@/ai/fakeProvider')
  return { getProvider: async () => fake.provider ?? real }
})

let token = ''
let paperId = ''
let otherPaperId = ''
let photoId = ''
let storageDir = ''
const tool = (name: string, args: Record<string, unknown> = {}) => call(token, name, args)
const paper = async () => (await tool('get_paper', { paperId })).json()

beforeAll(async () => {
  storageDir = await mkdtemp(join(tmpdir(), 'gazette-mcp2-'))
  process.env.STORAGE_DIR = storageDir
  process.env.AI_PROVIDER = 'fake'
  fake.env = { ...baseEnv }
  token = await getAccessToken('198.51.100.21')
  paperId = (await createPublication({ title: 'Writer Paper' })).id
  otherPaperId = (await createPublication({ title: 'Other Paper' })).id
  const jpeg = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#888888' } }).jpeg().toBuffer()
  const processed = await processUpload(storage(), paperId, 'photo-1', jpeg, 'image/jpeg')
  photoId = (await createPhotoRecord(paperId, { id: 'photo-1', ...processed })).id
})

afterAll(async () => {
  await prisma.publication.deleteMany({ where: { id: { in: [paperId, otherPaperId] } } })
  await rm(storageDir, { recursive: true, force: true })
})

describe('page tools', () => {
  it('adds, names, moves and deletes pages, returning a new revision each time', async () => {
    const before = (await paper()).revision
    const added = (await tool('add_page', { paperId })).json()
    expect(added.pages).toHaveLength(5)
    expect(added.revision).toBeGreaterThan(before)
    await tool('rename_page', { paperId, pageIndex: 4, name: 'Extra' })
    const moved = (await tool('move_page', { paperId, pageIndex: 4, toIndex: 0 })).json()
    expect(moved.pages[0]).toMatchObject({ index: 0, name: 'Extra' })
    const deleted = (await tool('delete_page', { paperId, pageIndex: 0 })).json()
    expect(deleted.pages).toHaveLength(4)
    expect((await tool('delete_page', { paperId, pageIndex: 40 })).isError).toBe(true)
  })

  it('apply_layout replaces a page with a template and creates its content', async () => {
    const out = (await tool('apply_layout', { paperId, pageIndex: 3, templateId: 'puzzles' })).json()
    expect(out.boxes.some((b: { kind: string }) => b.kind === 'crossword')).toBe(true)
    const content = (await tool('get_content', { paperId, type: 'crossword' })).json()
    expect(content.crosswords.length).toBeGreaterThan(0)
  })
})

describe('box tools', () => {
  it('adds, moves, locks and removes a box, and keeps it on the sheet', async () => {
    const added = (await tool('add_box', { paperId, pageIndex: 0, kind: 'story', xIn: 50, yIn: 2, wIn: 3, hIn: 4 })).json()
    expect(added.box.xIn).toBeLessThanOrEqual(10.625)
    const id = added.box.id
    const moved = (await tool('update_box', { paperId, boxId: id, xIn: 1, yIn: 1, wIn: 4, rotationDeg: 5 })).json()
    expect(moved.box).toMatchObject({ xIn: 1, yIn: 1, wIn: 4, rotationDeg: 5 })
    await tool('update_box', { paperId, boxId: id, locked: true })
    expect((await tool('update_box', { paperId, boxId: id, xIn: 2 })).isError).toBe(true)
    expect((await tool('remove_box', { paperId, boxId: id })).isError).toBe(true)
    await tool('update_box', { paperId, boxId: id, locked: false })
    expect((await tool('remove_box', { paperId, boxId: id })).isError).toBe(false)
  })

  it('sets columns and headline size on a story box, and refuses them on an ad box', async () => {
    const story = (await tool('add_box', { paperId, pageIndex: 0, kind: 'story', xIn: 1, yIn: 1, wIn: 4, hIn: 4 })).json().box.id
    const set = (await tool('update_box', { paperId, boxId: story, columns: 3, headlineSizePt: 60 })).json()
    expect(set.box).toMatchObject({ id: story, columns: 3, headlineSizePt: 60 })
    expect((await paper()).pages[0].boxes.find((b: { id: string }) => b.id === story)).toMatchObject({ columns: 3, headlineSizePt: 60 })
    const off = (await tool('update_box', { paperId, boxId: story, dropCap: false })).json()
    expect(off.box).toMatchObject({ columns: 3, dropCap: false })
    expect((await paper()).pages[0].boxes.find((b: { id: string }) => b.id === story)).toMatchObject({ dropCap: false })
    const ad = (await tool('add_box', { paperId, pageIndex: 0, kind: 'ad', xIn: 1, yIn: 6, wIn: 3, hIn: 3 })).json().box.id
    expect((await tool('update_box', { paperId, boxId: ad, columns: 2 })).isError).toBe(true)
    expect((await tool('update_box', { paperId, boxId: ad, headlineSizePt: 40 })).isError).toBe(true)
    expect((await tool('update_box', { paperId, boxId: ad, dropCap: false })).isError).toBe(true)
    await tool('update_box', { paperId, boxId: story, locked: true })
    expect((await tool('update_box', { paperId, boxId: story, columns: 2 })).isError).toBe(true)
  })

  it('headline boxes take text', async () => {
    const box = (await tool('add_box', { paperId, pageIndex: 0, kind: 'headline', xIn: 1, yIn: 1, wIn: 5, hIn: 1, text: 'VOWS EXCHANGED' })).json().box
    expect((await paper()).pages[0].boxes.find((b: { id: string }) => b.id === box.id).content).toEqual({ type: 'text', text: 'VOWS EXCHANGED' })
  })
})

describe('content tools and placing', () => {
  it('writes content, edits it, and places it in matching boxes', async () => {
    const article = (await tool('write_article', { paperId, sectionKind: 'editorial', headline: 'Bride Arrives', body: 'She came.\n\nShe saw.' })).json().article
    expect(article).toMatchObject({ headline: 'Bride Arrives', placed: false })
    expect(JSON.stringify(article)).not.toContain('aiTranscript')
    const edited = (await tool('update_article', { paperId, articleId: article.id, headline: 'Bride Arrives Early' })).json().article
    expect(edited.headline).toBe('Bride Arrives Early')

    const ad = (await tool('write_ad', { paperId, adKind: 'classified', headline: 'WANTED', body: 'One ring.' })).json().ad
    const extra = (await tool('write_extra', { paperId, extraKind: 'weather', title: 'Weather', items: [{ label: 'Noon', text: 'Sunny' }] })).json().extra
    const cw = (await tool('set_crossword_clues', {
      paperId, words: [{ answer: 'Nicole', clue: 'The bride' }, { answer: 'Ryan', clue: 'The groom' }, { answer: 'Cake', clue: 'Cut at the party' }],
    })).json().crossword
    expect(cw.words).toHaveLength(3)
    expect(cw.placements.length).toBeGreaterThan(0)
    const big = (await tool('set_crossword_clues', {
      paperId, crosswordId: cw.id, size: 21,
      words: [{ answer: 'Happily ever after today', clue: 'How it ends' }, { answer: 'Nicole', clue: 'The bride' }, { answer: 'Ryan', clue: 'The groom' }],
    })).json().crossword
    expect(big.size).toBe(21)
    expect(big.grid).toHaveLength(21)
    expect(big.placements[0]).toMatchObject({ answer: 'HAPPILYEVERAFTERTODAY', row: 10 })
    expect(big.unplaced).toEqual([])
    const kept = (await tool('set_crossword_clues', { paperId, crosswordId: cw.id, words: [{ answer: 'Ryan', clue: 'The groom' }] })).json().crossword
    expect(kept.size).toBe(21)
    expect((await tool('set_crossword_clues', { paperId, size: 22, words: [{ answer: 'Ryan', clue: 'The groom' }] })).isError).toBe(true)
    expect((await tool('set_crossword_clues', { paperId, crosswordId: cw.id, words: [{ answer: 'A'.repeat(22), clue: 'Too long' }] })).isError).toBe(true)
    const cap = (await tool('update_photo_caption', { paperId, photoId, caption: 'Cake time', credit: 'Aunt Sue' })).json().photo
    expect(cap).toMatchObject({ caption: 'Cake time', credit: 'Aunt Sue' })

    const box = async (kind: string) => (await tool('add_box', { paperId, pageIndex: 1, kind, xIn: 1, yIn: 1, wIn: 3, hIn: 3 })).json().box.id
    const storyBox = await box('story')
    for (const [kind, contentType, contentId] of [['story', 'article', article.id], ['ad', 'ad', ad.id], ['extra', 'extra', extra.id], ['crossword', 'crossword', cw.id], ['photo', 'photo', photoId]]) {
      const boxId = kind === 'story' ? storyBox : await box(kind)
      expect((await tool('place_content', { paperId, boxId, contentType, contentId })).isError).toBe(false)
    }
    const placed = (await tool('get_content', { paperId })).json()
    expect(placed.articles.find((a: { id: string }) => a.id === article.id).placed).toBe(true)
    expect(placed.photos.find((p: { id: string }) => p.id === photoId).placed).toBe(true)
    expect((await tool('place_content', { paperId, boxId: storyBox, contentType: 'photo', contentId: photoId })).isError).toBe(true)
  })

  it('place_content refuses content from another paper', async () => {
    const foreign = await createContent(otherPaperId, 'article', { sectionKind: 'editorial', headline: 'Not Yours' })
    const boxId = (await tool('add_box', { paperId, pageIndex: 2, kind: 'story', xIn: 1, yIn: 1, wIn: 3, hIn: 3 })).json().box.id
    const refused = await tool('place_content', { paperId, boxId, contentType: 'article', contentId: foreign.id })
    expect(refused.isError).toBe(true)
    const stored = (await getDoc(paperId))!.pages[2].blocks.find((b) => b.id === boxId)!
    expect(stored.content).toEqual({ type: 'placeholder' })
  })
})

describe('view_photo', () => {
  it('returns a 320 px image block by default and the 1600 px preview on request, with no storage keys', async () => {
    const thumb = await tool('view_photo', { paperId, photoId })
    expect(thumb.isError).toBe(false)
    expect(thumb.content[0]).toMatchObject({ type: 'image', mimeType: 'image/jpeg' })
    expect((await sharp(Buffer.from(thumb.content[0].data!, 'base64')).metadata()).width).toBe(320)
    expect(JSON.parse(thumb.content[1].text!)).toMatchObject({ caption: 'Cake time', widthPx: 900, heightPx: 600, placed: true })
    const preview = await tool('view_photo', { paperId, photoId, size: 'preview' })
    expect((await sharp(Buffer.from(preview.content[0].data!, 'base64')).metadata()).width).toBe(900)
    for (const secret of ['original', 'photo-1/', '.jpg', 'variants']) expect(thumb.content[1].text).not.toContain(secret)
    expect((await tool('view_photo', { paperId: otherPaperId, photoId })).isError).toBe(true)
  })
})

describe('in-app AI and the revision check', () => {
  it('plan_paper (fake provider) replaces the pages with a validated, filled plan', async () => {
    const id = (await createPublication({ title: 'Planned Paper' })).id
    try {
      const out = (await tool('plan_paper', { paperId: id, replaceAllPages: true })).json()
      expect(out.pages).toHaveLength(4)
      expect(out.createdArticleIds.length).toBeGreaterThan(0)
      const content = (await tool('get_content', { paperId: id, type: 'article' })).json()
      expect(content.articles.some((a: { placed: boolean }) => a.placed)).toBe(true)
      expect((await tool('plan_paper', { paperId: id })).isError).toBe(true)
    } finally {
      await prisma.publication.delete({ where: { id } })
    }
  })

  it('a save that lands during an AI call is not overwritten: the tool says to reload', async () => {
    const id = (await createPublication({ title: 'Conflict Paper' })).id
    fake.provider = {
      ...fakeProvider,
      async planPaper(req) {
        await saveDoc((await getDoc(id))!) // the desk saves while the model is thinking
        return fakeProvider.planPaper(req)
      },
    }
    try {
      const before = await getRevision(id)
      const out = await tool('plan_paper', { paperId: id, replaceAllPages: true })
      expect(out.isError).toBe(true)
      expect(out.text).toContain('get_paper')
      expect(await getRevision(id)).toBe((before ?? 0) + 1)
      expect((await getDoc(id))!.pages.every((p) => p.blocks.length === 0)).toBe(true)
      expect(Object.keys((await listContent(id)).articles)).toHaveLength(0) // the stories it made were removed again
    } finally {
      fake.provider = null
      await prisma.publication.delete({ where: { id } })
    }
  })
})

describe('write_extra weather fields', () => {
  it('keeps icon and temperatures on a weather extra and drops them on other kinds', async () => {
    const items = [{ label: 'Sat Jan 16', text: 'Showers of happy tears', icon: 'rain', high: 72, low: '58' }]
    const weather = (await tool('write_extra', { paperId, extraKind: 'weather', title: 'Outlook', items })).json().extra
    expect(weather.data.items).toEqual(items)
    const menu = (await tool('write_extra', { paperId, extraKind: 'menu', title: 'Menu', items })).json().extra
    expect(menu.data.items).toEqual([{ label: 'Sat Jan 16', text: 'Showers of happy tears' }])
  })

  it('refuses more than five weather days', async () => {
    const items = Array.from({ length: 6 }, (_, i) => ({ label: `Day ${i}`, text: 'Sunny' }))
    expect((await tool('write_extra', { paperId, extraKind: 'weather', title: 'Too long', items })).isError).toBe(true)
  })
})
