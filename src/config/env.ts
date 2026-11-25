import { z } from 'zod'

/** An env var left blank (`KEY=""`) counts as unset. */
const optional = <T extends z.ZodType>(inner: T) => z.preprocess((v) => (v === '' ? undefined : v), inner.optional())

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  EDITOR_PASSPHRASE: z.string().min(8),
  SESSION_SECRET: z.string().min(32),
  /** Signs the Claude connector's codes and tokens. Unset = connector routes answer 503; rotating it revokes all connector access. */
  MCP_TOKEN_SECRET: optional(z.string().min(32)),
  /** Public origin of this app (https://...), used in the connector's OAuth metadata. Required in production for the connector. */
  PUBLIC_URL: optional(z.string().url().refine((u) => /^https?:\/\//i.test(u), 'must be http(s)')),
  /** This server's own address (http://127.0.0.1:<port>), used in development when PUBLIC_URL is unset. */
  INTERNAL_URL: optional(z.string().url()),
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
