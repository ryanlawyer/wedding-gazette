const FALLBACK = '/editor'
const ORIGIN = 'https://gazette.invalid'

/**
 * Only allow a same-origin path. Browsers treat backslashes and tabs in URLs
 * leniently ('/\evil.com' navigates off-site), so anything with a backslash,
 * control character, or encoded backslash is refused before resolving.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/')) return FALLBACK
  if (/[\\\u0000-\u001f\u007f]|%5c|%09|%0a|%0d/i.test(next)) return FALLBACK
  try {
    const url = new URL(next, ORIGIN)
    return url.origin === ORIGIN ? `${url.pathname}${url.search}${url.hash}` : FALLBACK
  } catch {
    return FALLBACK
  }
}
