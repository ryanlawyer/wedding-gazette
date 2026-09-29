// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClaudeProvider } from './claudeProvider'
import { fakeProvider } from './fakeProvider'
import { getProvider } from './getProvider'
import { GeminiProvider } from './providers/geminiProvider'
import { OpenAiProvider } from './providers/openaiProvider'
import { WritingError } from './provider'
import { draftPrompt, SYSTEM_PROMPT } from './prompts'

const { getWritingConnection, decryptKey } = vi.hoisted(() => ({
  getWritingConnection: vi.fn(),
  decryptKey: vi.fn(),
}))
vi.mock('@/settings/settingsRepo', () => ({ getWritingConnection }))
vi.mock('@/settings/crypto', () => ({ decryptKey }))

const brief = { couple: 'Ryan and Nicole', howTheyMet: 'at a party neither wanted to attend' }

describe('prompts', () => {
  it('carry the couple facts, the section voice, and the interview answers', () => {
    const p = draftPrompt({ sectionKind: 'police-blotter', brief, notes: 'Uncle Joe and the cake', answers: [{ question: 'Who?', answer: 'Uncle Joe' }] })
    expect(p).toContain('Ryan and Nicole')
    expect(p).toContain('Police blotter')
    expect(p).toMatch(/comic/i)
    expect(p).toContain('Uncle Joe and the cake')
    expect(SYSTEM_PROMPT).toMatch(/newspaper/i)
  })
})

describe('ClaudeProvider', () => {
  const parsed = { headline: 'H', deck: 'D', byline: 'B', dateline: '', body: 'Body', pullQuote: null }
  it('asks claude-opus-5 for structured output with refusal fallbacks and returns the parsed draft', async () => {
    const parse = vi.fn(async (_req: Record<string, unknown>) => ({ stop_reason: 'end_turn', parsed_output: parsed }))
    const provider = new ClaudeProvider({ beta: { messages: { parse } } } as never)
    expect(await provider.draft({ sectionKind: 'profile', brief, notes: '', answers: [] })).toEqual(parsed)
    const req = parse.mock.calls[0][0]
    expect(req).toMatchObject({ model: 'claude-opus-5', fallbacks: 'default', betas: ['server-side-fallback-2026-07-01'] })
  })
  it('turns a refusal or unparseable output into a friendly WritingError', async () => {
    const refusal = new ClaudeProvider({ beta: { messages: { parse: async () => ({ stop_reason: 'refusal', parsed_output: null }) } } } as never)
    await expect(refusal.draft({ sectionKind: 'profile', brief, notes: '', answers: [] })).rejects.toBeInstanceOf(WritingError)
  })
})

describe('layout methods', () => {
  it('ClaudeProvider asks with the layout schema for planPaper and fillPage', async () => {
    const parse = vi.fn(async (_req: Record<string, unknown>) => ({ stop_reason: 'end_turn', parsed_output: { pages: [{ templateId: 'front-page', sections: [] }], assignments: [], layouts: [{ blocks: [] }] } }))
    const provider = new ClaudeProvider({ beta: { messages: { parse } } } as never)
    await provider.planPaper({ brief, content: [] })
    await provider.fillPage({ brief, content: [], boxes: [] })
    await provider.generateLayouts({ era: 'tabloid-1970' as const, pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.375, kinds: ['story' as const] })
    const format = (i: number) => JSON.stringify(parse.mock.calls[i][0].output_config)
    expect(format(0)).toContain('templateId')
    expect(format(1)).toContain('assignments')
    expect(format(2)).toContain('layouts')
  })

  it('fakeProvider answers generateLayouts with three arrangements', async () => {
    expect((await fakeProvider.generateLayouts({ era: 'tabloid-1970' as const, pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.375, kinds: ['story' as const] })).layouts).toHaveLength(3)
  })
})

describe('fakeProvider', () => {
  it('returns deterministic content for every action', async () => {
    expect((await fakeProvider.interview({ sectionKind: 'profile', brief, notes: '' })).questions.length).toBeGreaterThan(0)
    expect((await fakeProvider.draft({ sectionKind: 'profile', brief, notes: '', answers: [] })).headline).toBeTruthy()
    expect((await fakeProvider.suggestMastheads({ brief })).names.length).toBeGreaterThanOrEqual(3)
  })
})

describe('getProvider order: fake, connection, env, null', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    getWritingConnection.mockReset()
    decryptKey.mockReset()
  })

  it('returns the fake provider first when AI_PROVIDER=fake', async () => {
    vi.stubEnv('AI_PROVIDER', 'fake')
    getWritingConnection.mockResolvedValue(null)
    expect(await getProvider()).toBe(fakeProvider)
  })

  it('uses the writing connection when one is set', async () => {
    vi.stubEnv('AI_PROVIDER', '')
    getWritingConnection.mockResolvedValue({ provider: 'anthropic', model: 'claude-x', keyCiphertext: 'ct' })
    decryptKey.mockReturnValue('sk-connection')
    const provider = await getProvider()
    expect(provider).toBeInstanceOf(ClaudeProvider)
    expect(provider).not.toBe(fakeProvider)
    expect(decryptKey).toHaveBeenCalledWith('ct')
  })

  it('returns the matching provider for a gemini, openai, or openrouter connection', async () => {
    vi.stubEnv('AI_PROVIDER', '')
    decryptKey.mockReturnValue('sk-test')

    getWritingConnection.mockResolvedValue({ provider: 'gemini', model: 'gemini-2.5-flash', keyCiphertext: 'ct' })
    expect(await getProvider()).toBeInstanceOf(GeminiProvider)

    getWritingConnection.mockResolvedValue({ provider: 'openai', model: 'gpt-5', keyCiphertext: 'ct' })
    expect(await getProvider()).toBeInstanceOf(OpenAiProvider)

    getWritingConnection.mockResolvedValue({ provider: 'openrouter', model: 'anthropic/claude-3.5', keyCiphertext: 'ct' })
    expect(await getProvider()).toBeInstanceOf(OpenAiProvider)
  })

  it('rejects an unknown provider and an unreadable key', async () => {
    vi.stubEnv('AI_PROVIDER', '')
    decryptKey.mockReturnValue('sk-test')
    getWritingConnection.mockResolvedValue({ provider: 'mistral', model: 'x', keyCiphertext: 'ct' })
    await expect(getProvider()).rejects.toBeInstanceOf(WritingError)

    getWritingConnection.mockResolvedValue({ provider: 'anthropic', model: 'claude-x', keyCiphertext: 'bad' })
    decryptKey.mockImplementation(() => { throw new Error('tampered') })
    await expect(getProvider()).rejects.toBeInstanceOf(WritingError)
  })

  it('falls back to the env key, then null', async () => {
    vi.stubEnv('AI_PROVIDER', '')
    getWritingConnection.mockResolvedValue(null)
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-env')
    expect(await getProvider()).toBeInstanceOf(ClaudeProvider)

    vi.stubEnv('ANTHROPIC_API_KEY', '')
    expect(await getProvider()).toBeNull()
  })
})
