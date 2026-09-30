// @vitest-environment node
import OpenAI from 'openai'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import type { Block, PublicationDoc } from '@/domain/types'
import { useEditorStore } from '@/editor/store'
import { applyPolish } from './apply'
import { ClaudeVisionProvider } from './claude'
import { GeminiVisionProvider } from './gemini'
import { OpenAiVisionProvider } from './openai'
import type { PageContext, RawIssue } from './schemas'
import { testPng } from './testImage'
import { VisionError } from './types'
import { validateIssues } from './validate'

const block = (id: string, kind: Block['kind'], xIn: number, yIn: number, wIn: number, hIn: number, extra: Partial<Block> = {}): Block =>
  ({ ...newBlock(kind), id, xIn, yIn, wIn, hIn, ...extra })

// An 11 x 17 in page with a 0.375 in safe area. `story` holds an article; `photo` sits to its right.
const story = block('story', 'story', 0.5, 0.5, 4, 4, { content: { type: 'ref', contentType: 'article', contentId: 'a1' } })
const photo = block('photo', 'photo', 5, 0.5, 4, 4, { content: { type: 'ref', contentType: 'photo', contentId: 'p1' } })
const head = block('head', 'headline', 0.5, 5, 9, 1)
const other = block('other', 'story', 0.5, 8, 4, 4)

function docWith(blocks: Block[]): PublicationDoc {
  const doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  return { ...doc, pages: doc.pages.map((p, i) => (i === 0 ? { ...p, blocks } : p)) }
}

const issue = (blockId: string | undefined, fix: RawIssue['fix']): RawIssue => ({ blockId, problem: 'A problem.', fix })

describe('polish validator', () => {
  const doc = docWith([story, photo, head, other])

  it('keeps good fixes and drops an off-page block, an out-of-safe-area resize, an overlapping move, and an unusable trim or font size', () => {
    const { issues, dropped } = validateIssues(doc, doc.pages[0], [
      issue('story', { kind: 'move', xIn: 0.6, yIn: 0.5 }), // good; 0.6 snaps to 0.625, still clear of the photo at x 5
      issue('nope', { kind: 'move', xIn: 1, yIn: 1 }), // block is not on this page
      issue(undefined, { kind: 'trim' }), // no block to fix
      issue('photo', { kind: 'resize', wIn: 4, hIn: 20 }), // runs off the page
      issue('head', { kind: 'move', xIn: 0.5, yIn: 4 }), // lands on the story and photo
      issue('photo', { kind: 'trim' }), // only stories are trimmed
      issue('head', { kind: 'fontSize', sizePt: 900 }), // absurd size
      issue('head', { kind: 'fontSize', sizePt: 60 }), // good
      issue('story', { kind: 'trim' }), // good
      issue('story', { kind: 'swap', targetBlockId: 'other' }), // good: two stories
      issue('story', { kind: 'swap', targetBlockId: 'photo' }), // different kinds
    ])
    expect(issues.map((i) => `${i.blockId}:${i.fix.kind}`)).toEqual(['story:move', 'head:fontSize', 'story:trim', 'story:swap'])
    expect(issues[0].fix).toEqual({ kind: 'move', xIn: 0.625, yIn: 0.5 })
    expect(dropped).toBe(7)
  })

  it('checks later moves against earlier kept ones, so applying them together cannot collide', () => {
    const { issues } = validateIssues(doc, doc.pages[0], [
      issue('other', { kind: 'move', xIn: 0.5, yIn: 12 }), // good
      issue('head', { kind: 'move', xIn: 0.5, yIn: 12 }), // now the same spot as `other`
    ])
    expect(issues.map((i) => i.blockId)).toEqual(['other'])
  })
})

describe('polish validator and rotation', () => {
  it('drops a move of a rotated block and treats a rotated neighbour as the box it draws', () => {
    const turned = block('turned', 'photo', 5, 9, 4, 1, { rotationDeg: 90 }) // drawn as a 1 x 4 box centred at (7, 9.5)
    const doc = docWith([story, turned, other])
    const { issues } = validateIssues(doc, doc.pages[0], [
      issue('turned', { kind: 'move', xIn: 5, yIn: 6 }), // rotated blocks are left alone
      issue('other', { kind: 'resize', wIn: 6, hIn: 4 }), // ends at x 6.5, just touching the drawn box
      issue('other', { kind: 'resize', wIn: 7, hIn: 4 }), // ends at 7.5, into the drawn box
    ])
    expect(issues.map((i) => i.blockId + ':' + i.fix.kind)).toEqual(['other:resize'])
  })
})

describe('applying polish fixes is one undo step', () => {
  beforeEach(() => useEditorStore.getState().load(docWith([])))

  it('moves, resizes, sets a font size, and swaps in one step, and undo restores the page', () => {
    const before = docWith([story, photo, head, other])
    useEditorStore.getState().load(before)
    const { issues } = validateIssues(before, before.pages[0], [
      issue('story', { kind: 'move', xIn: 0.5, yIn: 1 }),
      issue('photo', { kind: 'resize', wIn: 3, hIn: 3 }),
      issue('head', { kind: 'fontSize', sizePt: 60 }),
      issue('story', { kind: 'swap', targetBlockId: 'other' }),
    ])
    expect(issues).toHaveLength(4)
    useEditorStore.getState().apply((d) => applyPolish(d, before.pages[0].id, issues))
    const s = useEditorStore.getState()
    expect(s.past).toHaveLength(1)
    const [a, p, h, o] = s.doc!.pages[0].blocks
    expect([a.yIn, p.wIn, h.style.sizePt]).toEqual([1, 3, 60])
    expect(a.content.type).toBe('placeholder') // swapped with `other`, which was empty
    expect(o.content).toEqual(story.content)
    s.undo()
    expect(useEditorStore.getState().doc).toBe(before)
  })
})

// ---------- providers: each builds its request with the image and parses a valid reply ----------
const context: PageContext = { pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.375, blocks: [{ id: 'story', kind: 'story', xIn: 0.5, yIn: 0.5, wIn: 4, hIn: 4 }] }
const reply = { issues: [{ blockId: 'story', problem: 'Too long.', fix: { kind: 'trim' } }] }
const png = testPng()
const b64 = png.toString('base64')

async function errOf(run: () => Promise<unknown>): Promise<VisionError> {
  try { await run() } catch (err) { return err as VisionError }
  throw new Error('expected the call to fail')
}

describe('vision providers', () => {
  it('Claude sends an image content block and returns the parsed reply', async () => {
    const parse = vi.fn(async (_req: { model: string; messages: { content: { type: string; source?: { data: string } }[] }[] }) => ({ stop_reason: 'end_turn', parsed_output: reply }))
    const provider = new ClaudeVisionProvider({ beta: { messages: { parse } } } as never, 'claude-x')
    expect(await provider.critiquePage(png, context)).toEqual(reply)
    const req = parse.mock.calls[0][0]
    expect(req.model).toBe('claude-x')
    expect(req.messages[0].content.find((c) => c.type === 'image')?.source?.data).toBe(b64)
  })

  it('Gemini sends inline image data and returns the parsed reply', async () => {
    const generateContent = vi.fn(async (_req: { contents: { parts: { inlineData?: { mimeType: string; data: string } }[] }[] }) => ({ text: JSON.stringify(reply), candidates: [{ finishReason: 'STOP' }] }))
    const provider = new GeminiVisionProvider({ models: { generateContent } } as never, 'gemini-x')
    expect(await provider.critiquePage(png, context)).toEqual(reply)
    expect(generateContent.mock.calls[0][0].contents[0].parts.find((p) => p.inlineData)?.inlineData).toEqual({ mimeType: 'image/png', data: b64 })
  })

  it('OpenAI sends an image data URL and returns the parsed reply', async () => {
    const create = vi.fn(async (_req: { messages: { content: unknown }[] }) => ({ choices: [{ message: { content: JSON.stringify(reply), refusal: null } }] }))
    const provider = new OpenAiVisionProvider({ chat: { completions: { create } } } as never, 'gpt-x')
    expect(await provider.critiquePage(png, context)).toEqual(reply)
    const parts = create.mock.calls[0][0].messages[1].content as { type: string; image_url?: { url: string } }[]
    expect(parts.find((p) => p.type === 'image_url')?.image_url?.url).toBe(`data:image/png;base64,${b64}`)
  })

  it('turns a bad reply and a provider failure into a friendly error with no leaked body', async () => {
    const bad = new OpenAiVisionProvider({ chat: { completions: { create: async () => ({ choices: [{ message: { content: 'not json' } }] }) } } } as never, 'm')
    await expect(bad.critiquePage(png, context)).rejects.toBeInstanceOf(VisionError)
    const boom = new OpenAiVisionProvider({ chat: { completions: { create: async () => { throw new Error('sk-secret-leaked') } } } } as never, 'm')
    const err = await boom.critiquePage(png, context).catch((e: Error) => e)
    expect(err).toBeInstanceOf(VisionError)
    expect((err as Error).message).not.toContain('sk-secret-leaked')
  })

  it('OpenAI vision tells out-of-credit from busy on a 429, and names the status of other errors', async () => {
    const failWith = (err: unknown) => new OpenAiVisionProvider({ chat: { completions: { create: async () => { throw err } } } } as never, 'm')
    const quota = new OpenAI.RateLimitError(429, { code: 'insufficient_quota', message: 'sk-secret-leaked' }, 'sk-secret-leaked', new Headers())
    const quotaErr = await errOf(() => failWith(quota).critiquePage(png, context))
    expect(quotaErr.message).toMatch(/credit|quota/i)
    expect(quotaErr.message).not.toContain('sk-secret-leaked')
    const byType = new OpenAI.RateLimitError(429, { type: 'insufficient_quota', code: null, message: 'sk-secret-leaked' }, 'sk-secret-leaked', new Headers())
    const byTypeErr = await errOf(() => failWith(byType).critiquePage(png, context))
    expect(byTypeErr.message).toMatch(/credit|quota/i)
    expect(byTypeErr.code).toBe('insufficient_quota')
    const busyErr = await errOf(() => failWith(new OpenAI.RateLimitError(429, { code: 'rate_limit_exceeded' }, 'slow', new Headers())).critiquePage(png, context))
    expect(busyErr.message).toMatch(/busy/i)
    expect(busyErr.code).toBe('rate_limit_exceeded')
    const otherErr = await errOf(() => failWith(new OpenAI.NotFoundError(404, undefined, 'nope', new Headers())).critiquePage(png, context))
    expect(otherErr.message).toContain('HTTP 404')
    expect(otherErr.status).toBe(404)
  })
})
