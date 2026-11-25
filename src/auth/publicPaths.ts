const PUBLIC = [
  /^\/login$/, /^\/api\/auth\/login$/, /^\/read(\/|$)/, /^\/api\/read(\/|$)/, /^\/api\/health$/,
  // Claude connector: each of these enforces its own auth (bearer token, passphrase form, PKCE + code,
  // single-use photo upload token).
  /^\/api\/mcp$/, /^\/api\/mcp\/photo-upload$/, /^\/oauth(\/|$)/, /^\/\.well-known\/oauth-/,
]

export function isPublicPath(pathname: string): boolean {
  return PUBLIC.some((re) => re.test(pathname))
}
