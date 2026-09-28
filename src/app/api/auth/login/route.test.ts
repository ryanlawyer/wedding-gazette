// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest'

let POST: (req: Request) => Promise<Response>

beforeAll(async () => {
  Object.assign(process.env, {
    DATABASE_URL: 'postgresql://x', EDITOR_PASSPHRASE: 'right passphrase', SESSION_SECRET: 's'.repeat(40),
  })
  ;({ POST } = await import('./route'))
})

const attempt = (passphrase: unknown, ip = '10.0.0.1') =>
  POST(new Request('http://localhost/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ passphrase }),
  }))

describe('POST /api/auth/login', () => {
  it('sets an httpOnly session cookie on the right passphrase', async () => {
    const res = await attempt('right passphrase', '10.0.0.9')
    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toMatch(/gazette_session=.+HttpOnly/i)
  })
  it('rejects a wrong or missing passphrase without a cookie', async () => {
    expect((await attempt('nope', '10.0.0.2')).status).toBe(401)
    expect((await attempt(undefined, '10.0.0.3')).status).toBe(400)
    expect((await attempt('nope', '10.0.0.2')).headers.get('set-cookie')).toBeNull()
  })
  it('locks an IP out with 429 after five attempts, even for the right passphrase', async () => {
    for (let i = 0; i < 5; i++) expect((await attempt('wrong', '10.0.0.4')).status).toBe(401)
    const locked = await attempt('right passphrase', '10.0.0.4')
    expect(locked.status).toBe(429)
    expect(Number(locked.headers.get('retry-after'))).toBeGreaterThan(0)
    expect((await attempt('right passphrase', '10.0.0.5')).status).toBe(200)
  })
})
