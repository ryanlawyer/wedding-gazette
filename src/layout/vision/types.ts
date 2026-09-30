import { WritingError } from '@/ai/provider'
import { isOutOfCredit } from '@/lib/providerLog'
import type { CritiqueResult, PageContext } from './schemas'

/** A vision-capable model that looks at a page image and proposes fixes. Nothing it returns is trusted as geometry. */
export interface VisionProvider {
  critiquePage(image: Buffer, context: PageContext): Promise<CritiqueResult>
}

/** A user-facing vision failure. Extends WritingError so routes and the Settings test show its message as-is. */
export class VisionError extends WritingError {}

export const VISION_KEY_REJECTED = 'The AI key was rejected. Check the key in Settings.'
export const VISION_QUOTA = 'The AI account is out of credit or quota. Add credit with the provider.'
export const VISION_BUSY = 'The vision assistant is busy. Try again in a minute.'
export const VISION_UNREACHABLE = 'Could not reach the vision assistant. Check the connection.'

/** Any other provider error: name the HTTP status when there is one, never the provider's own text. `codes` are the reply's safe machine codes. */
export function visionFailed(status?: number, codes: readonly string[] = []): VisionError {
  if (isOutOfCredit(status, codes)) return new VisionError(VISION_QUOTA, status, codes[0])
  const message = status ? `The vision assistant returned an error (HTTP ${status}). Try again.` : 'The vision assistant returned an error. Try again.'
  return new VisionError(message, status, codes[0])
}

export const VISION_UNEXPECTED = 'The vision assistant returned something unexpected. Try again.'
