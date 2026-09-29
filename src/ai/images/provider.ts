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

/** A plain, user-facing failure from an image call. Routes surface its message; it never carries a key or raw body. `status` is the numeric HTTP status or 'network', nothing else. */
export class ImageError extends Error {
  constructor(message: string, readonly status?: FailureStatus) {
    super(message)
  }
}

export const NO_IMAGE = 'The image AI declined to draw this. Try rewording your prompt.'

/** Status-based message only — the provider's raw body could echo the submitted key, so it is never included. */
export function httpImageError(status: number): ImageError {
  if (status === 401 || status === 403) return new ImageError('The image AI key was rejected by the provider.', status)
  if (status === 402) return new ImageError('The image AI account is out of credit or quota. Add credit with the provider.', status)
  if (status === 429) return new ImageError('The image AI is busy. Try again in a minute.', status)
  return new ImageError(`The image AI returned an error (HTTP ${status}).`, status)
}
