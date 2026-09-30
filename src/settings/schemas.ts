import { z } from 'zod'
import { CAPABILITIES, PROVIDERS } from './providers'

const purpose = z.enum(['writing', 'image', 'vision'])

const KEY_INVALID_CHARS = 'The key contains invalid characters.'
const KEY_BLANK = 'The key cannot be blank.'

/** The only validation messages a route may show. zod's own messages are never passed through. */
const OWN_MESSAGES: ReadonlySet<string> = new Set([KEY_INVALID_CHARS, KEY_BLANK])

// No control characters (a line-wrapped key can make a provider SDK throw an error that echoes it) and
// not blank (a whitespace-only value would silently overwrite a working key on edit).
const apiKey = z
  .string()
  .min(1, KEY_BLANK)
  .max(400)
  .regex(/^[^\u0000-\u001f\u007f]+$/, KEY_INVALID_CHARS)
  .refine((v) => v.trim().length > 0, KEY_BLANK)

export const createConnectionBody = z.object({
  provider: z.enum(PROVIDERS),
  capability: z.enum(CAPABILITIES),
  label: z.string().trim().min(1).max(80),
  model: z.string().trim().min(1).max(200),
  key: apiKey,
})

export const updateConnectionBody = z.object({
  label: z.string().trim().min(1).max(80).optional(),
  model: z.string().trim().min(1).max(200).optional(),
  key: apiKey.optional(),
})

export const picksBody = z.object({
  purpose,
  connectionId: z.string().min(1).nullable(),
})

export const modelsBody = z.object({
  provider: z.enum(PROVIDERS),
  capability: z.enum(CAPABILITIES),
  connectionId: z.string().min(1).optional(),
  key: apiKey.optional(),
})

export const testBody = z.object({
  connectionId: z.string().min(1),
})

/**
 * What a settings route says about a body that failed to parse: the first failing field's message when it
 * is one of ours (written above, so it can never hold a submitted value), otherwise `Invalid request: <field>`.
 */
export function describeInvalid(error: z.ZodError): string {
  const issue = error.issues[0]
  return issue && OWN_MESSAGES.has(issue.message) ? issue.message : `Invalid request: ${issue?.path.join('.') || 'input'}`
}

export type CreateConnectionBody = z.infer<typeof createConnectionBody>
export type UpdateConnectionBody = z.infer<typeof updateConnectionBody>
export type PicksBody = z.infer<typeof picksBody>
export type ModelsBody = z.infer<typeof modelsBody>
