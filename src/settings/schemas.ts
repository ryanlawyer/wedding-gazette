import { z } from 'zod'
import { CAPABILITIES, PROVIDERS } from './providers'

const purpose = z.enum(['writing', 'image', 'vision'])

// No control characters (a line-wrapped key can make a provider SDK throw an error that echoes it) and
// not blank (a whitespace-only value would silently overwrite a working key on edit).
const apiKey = z
  .string()
  .min(1)
  .max(400)
  .regex(/^[^\u0000-\u001f\u007f]+$/, 'The key contains invalid characters.')
  .refine((v) => v.trim().length > 0, 'The key cannot be blank.')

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

export type CreateConnectionBody = z.infer<typeof createConnectionBody>
export type UpdateConnectionBody = z.infer<typeof updateConnectionBody>
export type PicksBody = z.infer<typeof picksBody>
export type ModelsBody = z.infer<typeof modelsBody>
