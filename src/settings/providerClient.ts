import { GeminiImageProvider } from '@/ai/images/geminiProvider'
import { OpenAiImageProvider } from '@/ai/images/openaiProvider'
import { buildWritingProvider } from '@/ai/providers'
import { ImageError } from '@/ai/images/provider'
import { WritingError } from '@/ai/provider'
import { createRateLimiter } from '@/auth/rateLimit'
import { verifyVision } from '@/layout/vision/build'
import { ProviderError, type Capability, type Provider } from './providers'

/** Shared limiter for the two routes that call providers (list models, test): 20 per minute. */
export const providerLimiter = createRateLimiter({ max: 20, windowMs: 60_000 })

export interface TestTarget {
  provider: Provider
  capability: Capability
  model: string
  apiKey: string
}

/**
 * `status` is the provider's numeric HTTP status, 'network' when no response came back, or 'none' when the
 * failure had no HTTP cause. `code` is the provider's machine error code (pattern-checked), or null.
 */
export type TestResult = { ok: true } | { ok: false; error: string; status: number | 'network' | 'none'; code: string | null }

function messageOf(err: unknown): string {
  if (err instanceof WritingError || err instanceof ImageError || err instanceof ProviderError) return err.message
  return 'Could not reach the provider.'
}

function statusOf(err: unknown): number | 'network' | 'none' {
  return err instanceof WritingError || err instanceof ImageError ? err.status ?? 'none' : 'none'
}

function codeOf(err: unknown): string | null {
  return err instanceof WritingError || err instanceof ImageError ? err.code : null
}

/**
 * Test a connection. A text connection makes one tiny real structured call through its writing
 * provider, so a wrong key or a model that cannot return valid JSON fails here (ruling D-W1-1 §6,
 * hub ruling R-W1-1-a). A vision connection makes one tiny real vision call with a generated image
 * (W1-5). Image connections are handled earlier in the `try` by chunk W1-3.
 */
export async function testConnection(target: TestTarget): Promise<TestResult> {
  try {
    if (target.capability === 'image') {
      const provider = target.provider === 'gemini'
        ? new GeminiImageProvider(target.apiKey, target.model)
        : new OpenAiImageProvider(target.apiKey, target.model)
      await provider.generate({ prompt: 'A small black dot on white.' })
      return { ok: true }
    }
    if (target.capability === 'vision') {
      await verifyVision(target.provider, target.apiKey, target.model)
      return { ok: true }
    }
    await buildWritingProvider(target.provider, target.apiKey, target.model).verify()
    return { ok: true }
  } catch (err) {
    return { ok: false, error: messageOf(err), status: statusOf(err), code: codeOf(err) }
  }
}
