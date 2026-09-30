import { isOutOfCredit, safeCode } from '@/lib/providerLog'
import type { FailureStatus } from '../provider'

/** Image generation and stylization behind one interface. Implementations use plain `fetch` (no SDKs). */

export interface ImageResult {
  /** Raw image bytes, ready for the upload pipeline. */
  data: Buffer
  /** MIME type of `data`, always one the upload pipeline accepts. */
  mime: string
}

export interface GenerateRequest {
  /** The full prompt, era style and guardrails already appended (see styles.ts). */
  prompt: string
}

export interface StylizeRequest {
  prompt: string
  /** The uploaded photo to redraw. */
  image: Buffer
  imageMime: string
}

export interface ImageProvider {
  generate(req: GenerateRequest): Promise<ImageResult>
  stylize(req: StylizeRequest): Promise<ImageResult>
}

/** A plain, user-facing failure from an image call. Routes surface its message; it never carries a key or raw body. `status` is the numeric HTTP status or 'network', and `code` a pattern-checked machine code (or null), nothing else. */
export class ImageError extends Error {
  readonly code: string | null

  constructor(message: string, readonly status?: FailureStatus, code?: unknown) {
    super(message)
    this.code = safeCode(code)
  }
}

export const NO_IMAGE = 'The image AI declined to draw this. Try rewording your prompt.'

/** Status-based message only — the provider's raw body could echo the submitted key, so it is never included. `codes` are the reply's safe machine codes. */
export function httpImageError(status: number, codes: readonly string[] = []): ImageError {
  const code = codes[0]
  if (isOutOfCredit(status, codes)) return new ImageError('The image AI account is out of credit or quota. Add credit with the provider.', status, code)
  if (status === 401 || status === 403) return new ImageError('The image AI key was rejected by the provider.', status, code)
  if (status === 429) return new ImageError('The image AI is busy. Try again in a minute.', status, code)
  return new ImageError(`The image AI returned an error (HTTP ${status}).`, status, code)
}
