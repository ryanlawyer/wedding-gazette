import { z } from 'zod'
import { isOutOfCredit } from '@/lib/providerLog'
import { WritingError } from '../provider'

export const WRITING_KEY_REJECTED = 'The AI key was rejected. Check the key in Settings.'
export const WRITING_BUSY = 'The writing assistant is busy. Try again in a minute.'
export const WRITING_QUOTA = 'The AI account is out of credit or quota. Add credit with the provider.'
export const WRITING_UNREACHABLE = 'Could not reach the writing assistant. Check the connection.'

/** Any other provider error: name the HTTP status when there is one, never the provider's own text. `codes` are the reply's safe machine codes. */
export function writingFailed(status?: number, codes: readonly string[] = []): WritingError {
  if (isOutOfCredit(status, codes)) return new WritingError(WRITING_QUOTA, status, codes[0])
  const message = status ? `The writing assistant returned an error (HTTP ${status}). Try again.` : 'The writing assistant returned an error. Try again.'
  return new WritingError(message, status, codes[0])
}

/**
 * Convert a Zod schema to a plain JSON Schema for a provider's structured-output request.
 * `$schema` is dropped because provider schema validators reject the meta-schema URL.
 */
export function toResponseJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema) as Record<string, unknown>
  delete json.$schema
  return json
}

/** Strip a leading ```json / ``` fence and its trailing ``` if the model wrapped its reply. */
const FENCE = /^```(?:json)?\s*|\s*```$/g

/**
 * Parse a model's JSON reply and validate it against the Zod schema. A missing body, unparseable
 * JSON, or a schema mismatch all become a friendly `WritingError` — never the raw provider text.
 */
export function parseStructured<T>(text: string | null | undefined, schema: z.ZodType<T>): T {
  if (!text || !text.trim()) throw new WritingError('The writing assistant returned an empty reply. Try again.')
  let data: unknown
  try {
    data = JSON.parse(text.trim().replace(FENCE, ''))
  } catch {
    throw new WritingError('The writing assistant returned something unexpected. Try again.')
  }
  const result = schema.safeParse(data)
  if (!result.success) throw new WritingError('The writing assistant returned something unexpected. Try again.')
  return result.data
}
