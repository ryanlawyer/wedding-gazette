import { WritingError } from '@/ai/provider'
import type { CritiqueResult, PageContext } from './schemas'

/** A vision-capable model that looks at a page image and proposes fixes. Nothing it returns is trusted as geometry. */
export interface VisionProvider {
  critiquePage(image: Buffer, context: PageContext): Promise<CritiqueResult>
}

/** A user-facing vision failure. Extends WritingError so routes and the Settings test show its message as-is. */
export class VisionError extends WritingError {}

export const VISION_KEY_REJECTED = 'The AI key was rejected. Check the key in Settings.'
export const VISION_BUSY = 'The vision assistant is busy. Try again in a minute.'
export const VISION_UNREACHABLE = 'Could not reach the vision assistant. Check the connection.'
export const VISION_FAILED = 'The vision assistant returned an error. Try again.'
export const VISION_UNEXPECTED = 'The vision assistant returned something unexpected. Try again.'
