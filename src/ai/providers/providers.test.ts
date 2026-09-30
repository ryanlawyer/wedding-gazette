// @vitest-environment node
import { ApiError } from '@google/genai'
import OpenAI from 'openai'
import { describe, expect, it, vi } from 'vitest'
import { WritingError } from '../provider'
import { GeminiProvider, geminiFromConnection } from './geminiProvider'
import { OpenAiProvider, openaiFromConnection, openrouterFromConnection } from './openaiProvider'

const brief = { couple: 'Ryan and Nicole' }
const draftReq = { sectionKind: 'profile' as const, brief, notes: '', answers: [] as { question: string; answer: string }[] }
const draft = { headline: 'H', deck: 'D', byline: 'B', dateline: '', body: 'Body', pullQuote: null }

/** Capture the WritingError message so we can assert it never leaks the raw provider body. */
async function messageOf(run: () => Promise<unknown>): Promise<string> {
  try { await run(); return '' } catch (err) { return err instanceof Error ? err.message : String(err) }
}

async function errOf(run: () => Promise<unknown>): Promise<WritingError> {
  try { await run() } catch (err) { return err as WritingError }
  throw new Error('expected the call to fail')
}

describe('GeminiProvider', () => {
  it('sends a JSON-schema request and returns the schema-validated draft', async () => {
    const generateContent = vi.fn(async (_req: { model: string; config: Record<string, unknown> }) =>
      ({ text: JSON.stringify(draft), candidates: [{ finishReason: 'STOP' }] }))
    const provider = new GeminiProvider({ models: { generateContent } } as never, 'gemini-2.5-flash')
    expect(await provider.draft(draftReq)).toEqual(draft)
    const req = generateContent.mock.calls[0][0]
    expect(req.model).toBe('gemini-2.5-flash')
    expect(req.config.responseMimeType).toBe('application/json')
    expect(req.config.responseJsonSchema).toBeTruthy()
  })

  it('turns invalid JSON and an auth error into a friendly WritingError with no leaked body', async () => {
    const bad = new GeminiProvider({ models: { generateContent: async () => ({ text: 'not json', candidates: [{ finishReason: 'STOP' }] }) } } as never, 'm')
    await expect(bad.draft(draftReq)).rejects.toBeInstanceOf(WritingError)
    const auth = new GeminiProvider({ models: { generateContent: async () => { throw new ApiError({ message: 'sk-secret-leaked', status: 401 }) } } } as never, 'm')
    const msg = await messageOf(() => auth.draft(draftReq))
    expect(msg).toMatch(/key/i)
    expect(msg).not.toContain('sk-secret-leaked')
  })

  it('reports an invalid key even when Gemini returns it as HTTP 400 (API_KEY_INVALID)', async () => {
    const bad = new GeminiProvider({ models: { generateContent: async () => { throw new ApiError({ message: 'API key not valid. Please pass a valid API key.', status: 400 }) } } } as never, 'm')
    expect(await messageOf(() => bad.draft(draftReq))).toMatch(/key/i)
  })

  it('names the HTTP status of any other provider error without echoing its text', async () => {
    const down = new GeminiProvider({ models: { generateContent: async () => { throw new ApiError({ message: 'sk-secret-leaked', status: 404 }) } } } as never, 'm')
    const err = await errOf(() => down.draft(draftReq))
    expect(err.message).toContain('HTTP 404')
    expect(err.message).not.toContain('sk-secret-leaked')
    expect(err.status).toBe(404)
  })

  it('treats a blocked prompt (promptFeedback.blockReason) as a refusal, not an empty reply', async () => {
    const blocked = new GeminiProvider({ models: { generateContent: async () => ({ promptFeedback: { blockReason: 'SAFETY' }, candidates: [] }) } } as never, 'm')
    await expect(blocked.draft(draftReq)).rejects.toBeInstanceOf(WritingError)
  })
})

describe('layout methods on Gemini and OpenAI', () => {
  it('Gemini sends the plan and fill schemas', async () => {
    const generateContent = vi.fn(async (_req: { config: { responseJsonSchema: unknown } }) => ({ text: JSON.stringify({ pages: [{ templateId: 'front-page', sections: [] }], assignments: [], layouts: [{ blocks: [] }] }), candidates: [{ finishReason: 'STOP' }] }))
    const provider = new GeminiProvider({ models: { generateContent } } as never, 'm')
    await provider.planPaper({ brief, content: [] })
    await provider.fillPage({ brief, content: [], boxes: [] })
    await provider.generateLayouts({ era: 'tabloid-1970' as const, pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.375, kinds: ['story' as const] })
    expect(JSON.stringify(generateContent.mock.calls[0][0].config.responseJsonSchema)).toContain('templateId')
    expect(JSON.stringify(generateContent.mock.calls[1][0].config.responseJsonSchema)).toContain('assignments')
    expect(JSON.stringify(generateContent.mock.calls[2][0].config.responseJsonSchema)).toContain('layouts')
  })
  it('OpenAI sends the plan and fill schemas', async () => {
    const create = vi.fn(async (_req: { response_format: unknown }) => ({ choices: [{ message: { content: JSON.stringify({ pages: [{ templateId: 'front-page', sections: [] }], assignments: [], layouts: [{ blocks: [] }] }), refusal: null } }] }))
    const provider = new OpenAiProvider({ chat: { completions: { create } } } as never, 'm')
    await provider.planPaper({ brief, content: [] })
    await provider.fillPage({ brief, content: [], boxes: [] })
    await provider.generateLayouts({ era: 'tabloid-1970' as const, pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.375, kinds: ['story' as const] })
    expect(JSON.stringify(create.mock.calls[0][0].response_format)).toContain('templateId')
    expect(JSON.stringify(create.mock.calls[1][0].response_format)).toContain('assignments')
    expect(JSON.stringify(create.mock.calls[2][0].response_format)).toContain('layouts')
  })
})

describe('OpenAiProvider (shared by OpenAI and OpenRouter)', () => {
  it('sends a json_schema request and returns the schema-validated draft', async () => {
    const create = vi.fn(async (_req: { model: string; response_format: { type: string } }) =>
      ({ choices: [{ message: { content: JSON.stringify(draft), refusal: null } }] }))
    const provider = new OpenAiProvider({ chat: { completions: { create } } } as never, 'gpt-5')
    expect(await provider.draft(draftReq)).toEqual(draft)
    const req = create.mock.calls[0][0]
    expect(req.model).toBe('gpt-5')
    expect(req.response_format.type).toBe('json_schema')
  })

  it('turns invalid JSON and an auth error into a friendly WritingError with no leaked body', async () => {
    const bad = new OpenAiProvider({ chat: { completions: { create: async () => ({ choices: [{ message: { content: '{ not json', refusal: null } }] }) } } } as never, 'm')
    await expect(bad.draft(draftReq)).rejects.toBeInstanceOf(WritingError)
    const auth = new OpenAiProvider({ chat: { completions: { create: async () => { throw new OpenAI.AuthenticationError(401, undefined, 'sk-secret-leaked', new Headers()) } } } } as never, 'm')
    const msg = await messageOf(() => auth.draft(draftReq))
    expect(msg).toMatch(/key/i)
    expect(msg).not.toContain('sk-secret-leaked')
  })

  it('tells out-of-credit apart from busy on a 429, and names the status of any other error', async () => {
    const failWith = (err: unknown) => new OpenAiProvider({ chat: { completions: { create: async () => { throw err } } } } as never, 'm')
    const quota = new OpenAI.RateLimitError(429, { code: 'insufficient_quota', message: 'sk-secret-leaked' }, 'sk-secret-leaked', new Headers())
    const quotaMsg = await messageOf(() => failWith(quota).draft(draftReq))
    expect(quotaMsg).toMatch(/credit|quota/i)
    expect(quotaMsg).not.toContain('sk-secret-leaked')
    const byType = new OpenAI.RateLimitError(429, { type: 'insufficient_quota', message: 'sk-secret-leaked' }, 'sk-secret-leaked', new Headers())
    expect(await messageOf(() => failWith(byType).draft(draftReq))).toMatch(/credit|quota/i)
    expect(await messageOf(() => failWith(new OpenAI.RateLimitError(429, { code: 'rate_limit_exceeded' }, 'slow', new Headers())).draft(draftReq))).toMatch(/busy/i)
    expect(await messageOf(() => failWith(new OpenAI.NotFoundError(404, undefined, 'sk-secret-leaked', new Headers())).draft(draftReq))).toContain('HTTP 404')
  })

  it('treats an explicit model refusal as a friendly WritingError', async () => {
    const refusing = new OpenAiProvider({ chat: { completions: { create: async () => ({ choices: [{ message: { content: null, refusal: 'I cannot help with that.' } }] }) } } } as never, 'm')
    await expect(refusing.draft(draftReq)).rejects.toBeInstanceOf(WritingError)
  })
})

describe('connection factories', () => {
  it('openaiFromConnection targets the OpenAI API', () => {
    const p = openaiFromConnection('k', 'gpt-5') as unknown as { client: OpenAI }
    expect(p).toBeInstanceOf(OpenAiProvider)
    expect(p.client.baseURL).toContain('api.openai.com')
  })
  it('openrouterFromConnection reuses the OpenAI SDK against the OpenRouter base URL', () => {
    const p = openrouterFromConnection('k', 'anthropic/claude-3.5') as unknown as { client: OpenAI }
    expect(p).toBeInstanceOf(OpenAiProvider)
    expect(p.client.baseURL).toContain('openrouter.ai/api/v1')
  })
  it('geminiFromConnection builds a GeminiProvider', () => {
    expect(geminiFromConnection('k', 'gemini-2.5-flash')).toBeInstanceOf(GeminiProvider)
  })
})
