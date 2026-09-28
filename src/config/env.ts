import { z } from 'zod'

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  EDITOR_PASSPHRASE: z.string().min(8),
  SESSION_SECRET: z.string().min(32),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
})

export type Env = z.infer<typeof schema>

/** Validate env; the error names bad keys and never echoes their values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source)
  if (result.success) return result.data
  const keys = result.error.issues.map((i) => i.path.join('.')).join(', ')
  throw new Error(`Invalid environment: ${keys}`)
}

let cached: Env | undefined
export function env(): Env {
  cached ??= parseEnv(process.env)
  return cached
}
