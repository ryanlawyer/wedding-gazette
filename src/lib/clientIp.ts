const PRIVATE = [
  /^10\./, /^127\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^169\.254\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /^::1$/, /^f[cd][0-9a-f]{2}:/i, /^fe80:/i,
]

const isPrivate = (ip: string): boolean => PRIVATE.some((re) => re.test(ip))

/**
 * Rate-limit key for the caller.
 * 1. Edge headers set by Cloudflare/Render (clients cannot override them there).
 * 2. Otherwise the rightmost *public* X-Forwarded-For entry: entries to its left
 *    are client-supplied (spoofable); private entries to its right are our own
 *    proxy hops and would lump every visitor into one key.
 */
export function clientIp(req: Request): string {
  const edge = req.headers.get('cf-connecting-ip') ?? req.headers.get('true-client-ip')
  if (edge?.trim()) return edge.trim()
  const hops = (req.headers.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  for (let i = hops.length - 1; i >= 0; i--) {
    if (!isPrivate(hops[i])) return hops[i]
  }
  return hops[0] ?? 'local'
}
