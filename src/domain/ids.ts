export type IdFn = () => string

export const defaultId: IdFn = () => {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  return `id-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
}

export function sequentialIds(prefix = 'id'): IdFn {
  let n = 0
  return () => `${prefix}-${++n}`
}
