const PUBLIC = [/^\/login$/, /^\/api\/auth\/login$/, /^\/read(\/|$)/, /^\/api\/read(\/|$)/, /^\/api\/health$/]

export function isPublicPath(pathname: string): boolean {
  return PUBLIC.some((re) => re.test(pathname))
}
