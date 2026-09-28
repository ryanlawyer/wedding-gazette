import { z } from 'zod'
import { WritingError } from '../provider'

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
