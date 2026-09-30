// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ImageError } from '@/ai/images/provider'
import { WritingError } from '@/ai/provider'

const { buildWritingProvider, listModels, verifyVision } = vi.hoisted(() => ({
  buildWritingProvider: vi.fn(),
  listModels: vi.fn(),
  verifyVision: vi.fn(),
}))
vi.mock('@/ai/providers', () => ({ buildWritingProvider }))
vi.mock('./models', () => ({ listModels }))
vi.mock('@/layout/vision/build', () => ({ verifyVision }))

import { testConnection } from './providerClient'

const verify = vi.fn()

describe('testConnection', () => {
  afterEach(() => {
    verify.mockReset()
    buildWritingProvider.mockReset()
    listModels.mockReset()
    verifyVision.mockReset()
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

  it('makes one real vision call for a vision connection instead of listing models', async () => {
    verifyVision.mockResolvedValue(undefined)
    const res = await testConnection({ provider: 'gemini', capability: 'vision', model: 'gemini-2.5-flash', apiKey: 'k' })
    expect(res).toEqual({ ok: true })
    expect(verifyVision).toHaveBeenCalledWith('gemini', 'k', 'gemini-2.5-flash')
    expect(listModels).not.toHaveBeenCalled()
    expect(buildWritingProvider).not.toHaveBeenCalled()
  })

  it('fails a vision connection whose key is rejected', async () => {
    verifyVision.mockRejectedValue(new WritingError('The AI key was rejected. Check the key in Settings.'))
    const res = await testConnection({ provider: 'openai', capability: 'vision', model: 'x', apiKey: 'bad' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/key/i)
  })

  it('shows an image provider failure as its own message, with its HTTP status', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"sk-secret-leaked"}', { status: 404 })))
    const res = await testConnection({ provider: 'gemini', capability: 'image', model: 'gemini-3-pro-image', apiKey: 'sk-secret-leaked' })
    vi.unstubAllGlobals()
    expect(res).toEqual({ ok: false, error: 'The image AI returned an error (HTTP 404).', status: 404, code: null })
  })

  it('reports the status a failure carried, "network" for a lost connection, and "none" for an untyped error', async () => {
    buildWritingProvider.mockReturnValue({ verify })
    verify.mockRejectedValueOnce(new WritingError('The writing assistant returned an error (HTTP 500). Try again.', 500))
    expect(await testConnection({ provider: 'gemini', capability: 'text', model: 'm', apiKey: 'k' })).toMatchObject({ ok: false, status: 500 })
    verify.mockRejectedValueOnce(new ImageError('Could not reach the image AI. Check the connection.', 'network'))
    expect(await testConnection({ provider: 'gemini', capability: 'text', model: 'm', apiKey: 'k' })).toMatchObject({ ok: false, status: 'network' })
    verify.mockRejectedValueOnce(new Error('sk-secret-leaked'))
    expect(await testConnection({ provider: 'gemini', capability: 'text', model: 'm', apiKey: 'k' })).toEqual({ ok: false, error: 'Could not reach the provider.', status: 'none', code: null })
  })
})
