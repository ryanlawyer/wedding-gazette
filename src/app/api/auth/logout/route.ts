import { SESSION_COOKIE } from '@/auth/session'
import { ok } from '@/lib/apiResponse'

export async function POST() {
  const res = ok({ loggedIn: false })
  res.cookies.set(SESSION_COOKIE, '', { path: '/', maxAge: 0 })
  return res
}
