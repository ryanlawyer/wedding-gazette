import type { FailureStatus } from '@/ai/provider'

/** A machine error code from a provider (`insufficient_quota`, `RESOURCE_EXHAUSTED`, ...). Anything else is dropped. */
const CODE_PATTERN = /^[A-Za-z0-9_.-]{1,64}$/

/** The value if it is a safe machine code, otherwise null. Provider messages and bodies never match. */
export function safeCode(value: unknown): string | null {
  return typeof value === 'string' && CODE_PATTERN.test(value) ? value : null
}

/** The safe machine codes among these values, in order. */
export function safeCodes(...values: unknown[]): string[] {
  return values.map(safeCode).filter((c): c is string => c !== null)
}

/**
 * The safe machine codes in a provider's JSON error reply (`{ error: { code, type, status } }`), read
 * from the named fields only. Nothing else in the body is looked at, kept or logged.
 */
export function codesFromBody(body: unknown, fields: readonly string[] = ['code', 'type', 'status']): string[] {
  const error = (body as { error?: unknown } | null)?.error
  if (typeof error !== 'object' || error === null) return []
  return safeCodes(...fields.map((f) => (error as Record<string, unknown>)[f]))
}

/**
 * Gemini's SDK error has no code field: its `message` is the JSON error body. Parse it only to read
 * `error.status` (e.g. `RESOURCE_EXHAUSTED`).
 */
export function geminiCodes(message: string): string[] {
  try {
    return codesFromBody(JSON.parse(message), ['status'])
  } catch {
    return []
  }
}

/** Codes that mean the account has no credit left, whichever provider reply or field they arrive in. */
const OUT_OF_CREDIT_CODES: ReadonlySet<string> = new Set(['insufficient_quota', 'billing_hard_limit_reached', 'billing_not_active'])

/** True for a 402, or when the reply's code or type names an exhausted account. One rule for the writing, vision and image paths. */
export function isOutOfCredit(status: number | undefined, codes: readonly string[]): boolean {
  return status === 402 || codes.some((c) => OUT_OF_CREDIT_CODES.has(c))
}

export interface ProviderFailure {
  status?: FailureStatus | 'none'
  code?: string | null
}

/**
 * One safe line per failed provider call: the context (route, provider, ...), status and code. Never the
 * provider's message or body, and never the error itself.
 */
export function logProviderFailure(tag: string, failure: ProviderFailure, context: Record<string, string | null> = {}): void {
  console.error(`${tag} failed`, JSON.stringify({ ...context, status: failure.status ?? 'none', code: safeCode(failure.code) }))
}
