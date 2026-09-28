// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WritingError } from '@/ai/provider'

const { buildWritingProvider, listModels } = vi.hoisted(() => ({
  buildWritingProvider: vi.fn(),
  listModels: vi.fn(),
}))
vi.mock('@/ai/providers', () => ({ buildWritingProvider }))
vi.mock('./models', () => ({ listModels }))

import { testConnection } from './providerClient'

const verify = vi.fn()

describe('testConnection', () => {
  afterEach(() => {
    verify.mockReset()
    buildWritingProvider.mockReset()
    listModels.mockReset()
  })

  it('runs one real structured call through verify() for an OpenRouter text connection', async () => {
    buildWritingProvider.mockReturnValue({ verify })
    verify.mockResolvedValue(undefined)
    const res = await testConnection({ provider: 'openrouter', capability: 'text', model: 'anthropic/claude-3.5', apiKey: 'k' })
    expect(res).toEqual({ ok: true })
    expect(buildWritingProvider).toHaveBeenCalledWith('openrouter', 'k', 'anthropic/claude-3.5')
    expect(verify).toHaveBeenCalledTimes(1)
    expect(listModels).not.toHaveBeenCalled()
  })

  it('fails an OpenRouter text connection whose key is rejected (closes R-W1-1-a)', async () => {
    buildWritingProvider.mockReturnValue({ verify })
    verify.mockRejectedValue(new WritingError('The AI key was rejected. Check the key in Settings.'))
    const res = await testConnection({ provider: 'openrouter', capability: 'text', model: 'x', apiKey: 'bad' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/key/i)
  })

  it('lists models for a non-text (vision) connection', async () => {
    listModels.mockResolvedValue(['gemini-2.5-flash'])
    const res = await testConnection({ provider: 'gemini', capability: 'vision', model: 'gemini-2.5-flash', apiKey: 'k' })
    expect(res).toEqual({ ok: true })
    expect(listModels).toHaveBeenCalled()
    expect(buildWritingProvider).not.toHaveBeenCalled()
  })
})
