import { createHash } from 'node:crypto'
import { PROVIDER_BASE_URL, ProviderError, type Capability, type Provider } from './providers'

/** Live model lists, filtered to the capability being configured and cached briefly in memory. */

interface RawModel {
  id: string
  methods?: string[]
  modalities?: string[]
}

const CACHE_MS = 5 * 60_000
const cache = new Map<string, { at: number; models: string[] }>()

/** A short, non-reversible fingerprint of the key, so cached lists never cross credentials. */
function keyFingerprint(apiKey: string): string {
  return createHash('sha256').update(apiKey).digest('hex').slice(0, 16)
}

/** Test helper: drop the in-memory cache. */
export function clearModelCache(): void {
  cache.clear()
}

function modelRequest(provider: Provider, apiKey: string): { url: string; init: RequestInit } {
  const base = PROVIDER_BASE_URL[provider]
  switch (provider) {
    case 'anthropic':
      return { url: `${base}/v1/models?limit=1000`, init: { headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' } } }
    case 'openai':
      return { url: `${base}/v1/models`, init: { headers: { authorization: `Bearer ${apiKey}` } } }
    case 'openrouter':
      return { url: `${base}/models`, init: { headers: { authorization: `Bearer ${apiKey}` } } }
    case 'gemini':
      return { url: `${base}/v1beta/models?pageSize=1000`, init: { headers: { 'x-goog-api-key': apiKey } } }
  }
}

function parseModels(provider: Provider, body: unknown): RawModel[] {
  const b = (body ?? {}) as Record<string, unknown>
  if (provider === 'gemini') {
    const arr = Array.isArray(b.models) ? (b.models as Record<string, unknown>[]) : []
    return arr.map((m) => ({
      id: String(m.name ?? '').replace(/^models\//, ''),
      methods: Array.isArray(m.supportedGenerationMethods) ? (m.supportedGenerationMethods as string[]) : undefined,
    }))
  }
  const arr = Array.isArray(b.data) ? (b.data as Record<string, unknown>[]) : []
  return arr.map((m) => {
    const arch = (m.architecture ?? {}) as Record<string, unknown>
    return {
      id: String(m.id ?? ''),
      modalities: Array.isArray(arch.output_modalities) ? (arch.output_modalities as string[]) : undefined,
    }
  })
}

function has(id: string, ...needles: string[]): boolean {
  return needles.some((n) => id.includes(n))
}

/** Light, permissive capability heuristic; the UI has a free-text fallback when this filters too hard. */
function modelHasCapability(provider: Provider, capability: Capability, m: RawModel): boolean {
  const id = m.id.toLowerCase()
  if (!id) return false
  switch (provider) {
    case 'anthropic':
      return id.startsWith('claude') // every current Claude model handles text and vision
    case 'openrouter':
      return capability === 'text' && (m.modalities ? m.modalities.includes('text') : true)
    case 'gemini': {
      const chat = (m.methods ? m.methods.includes('generateContent') : true) && id.startsWith('gemini') && !has(id, 'embedding')
      if (capability === 'image') return has(id, 'image', 'imagen')
      return chat && !has(id, 'image') // text and vision (Gemini chat models are multimodal)
    }
    case 'openai': {
      if (capability === 'image') return has(id, 'dall-e', 'gpt-image')
      const chat = /^(gpt-|o\d|chatgpt)/.test(id) && !has(id, 'image', 'audio', 'realtime', 'embedding', 'tts', 'whisper', 'moderation')
      if (capability === 'vision') return chat && /^(gpt-4|gpt-5|o\d|chatgpt)/.test(id)
      return chat
    }
  }
}

/** Pure filter, exported for testing. */
export function filterModels(provider: Provider, capability: Capability, models: RawModel[]): string[] {
  const kept = models.filter((m) => modelHasCapability(provider, capability, m)).map((m) => m.id).filter(Boolean)
  return Array.from(new Set(kept)).sort()
}

// Status-based only: never echo the provider's raw error body, which could contain the submitted key.
function readError(res: Response, provider: Provider): string {
  if (res.status === 401 || res.status === 403) return 'The API key was rejected by the provider.'
  if (res.status === 429) return 'The provider is rate-limiting requests. Try again in a minute.'
  return `The provider (${provider}) returned an error (HTTP ${res.status}).`
}

interface ListOptions {
  now?: number
  /** Skip the cache entirely (used when testing a connection — a stale hit must not pass a bad key). */
  useCache?: boolean
}

/** Fetch and filter a provider's model list. Throws `ProviderError` with a plain message on failure. */
export async function listModels(provider: Provider, capability: Capability, apiKey: string, opts: ListOptions = {}): Promise<string[]> {
  const now = opts.now ?? Date.now()
  const useCache = opts.useCache ?? true
  const cacheKey = `${provider}:${capability}:${keyFingerprint(apiKey)}`
  if (useCache) {
    const hit = cache.get(cacheKey)
    if (hit && now - hit.at < CACHE_MS) return hit.models
  }

  let res: Response
  const { url, init } = modelRequest(provider, apiKey)
  try {
    res = await fetch(url, init)
  } catch {
    throw new ProviderError(`Could not reach the provider (${provider}).`)
  }
  if (!res.ok) throw new ProviderError(readError(res, provider))
  const body = await res.json().catch(() => null)
  const models = filterModels(provider, capability, parseModels(provider, body))
  if (useCache) cache.set(cacheKey, { at: now, models })
  return models
}
