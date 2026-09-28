// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { ClaudeProvider } from './claudeProvider'
import { fakeProvider } from './fakeProvider'
import { WritingError } from './provider'
import { draftPrompt, SYSTEM_PROMPT } from './prompts'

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

describe('fakeProvider', () => {
  it('returns deterministic content for every action', async () => {
    expect((await fakeProvider.interview({ sectionKind: 'profile', brief, notes: '' })).questions.length).toBeGreaterThan(0)
    expect((await fakeProvider.draft({ sectionKind: 'profile', brief, notes: '', answers: [] })).headline).toBeTruthy()
    expect((await fakeProvider.suggestMastheads({ brief })).names.length).toBeGreaterThanOrEqual(3)
  })
})
