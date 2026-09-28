/**
 * The address the nearest proxy saw. Behind one trusted proxy (Render) the
 * rightmost X-Forwarded-For entry is set by that proxy; leftmost entries are
 * client-supplied and spoofable, so they are never used as a rate-limit key.
 */
export function clientIp(req: Request): string {
  const parts = (req.headers.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  return parts[parts.length - 1] ?? 'local'
}
