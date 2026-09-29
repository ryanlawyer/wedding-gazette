import { toResponseJsonSchema } from '@/ai/providers/support'
import { critiqueResult, type CritiqueResult } from './schemas'
import { VISION_UNEXPECTED, VisionError } from './types'

/** JSON Schema for a provider's structured-output request. */
export const critiqueJsonSchema = (): Record<string, unknown> => toResponseJsonSchema(critiqueResult)

const FENCE = /^```(?:json)?\s*|\s*```$/g

/** Parse a model's text reply and validate it. Any failure becomes a friendly error, never the raw reply. */
export function parseCritique(text: string | null | undefined): CritiqueResult {
  if (!text?.trim()) throw new VisionError(VISION_UNEXPECTED)
  let data: unknown
  try { data = JSON.parse(text.trim().replace(FENCE, '')) } catch { throw new VisionError(VISION_UNEXPECTED) }
  const result = critiqueResult.safeParse(data)
  if (!result.success) throw new VisionError(VISION_UNEXPECTED)
  return result.data
}
