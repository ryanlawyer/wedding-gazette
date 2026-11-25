import { afterEach, describe, expect, it, vi } from 'vitest'
import { stylizePhoto } from './imageClient'

afterEach(() => vi.unstubAllGlobals())

describe('imageClient errors', () => {
  it('names the HTTP status when the reply is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>Bad Gateway</html>', { status: 502 })))
    await expect(stylizePhoto('p', 'ph', 'sketch')).rejects.toThrow('The server did not answer (502). Try again in a minute.')
  })
  it('says you are signed out after a redirect to the login page', async () => {
    const res = new Response('<html>login</html>', { status: 200 })
    Object.defineProperty(res, 'redirected', { value: true })
    Object.defineProperty(res, 'url', { value: 'http://localhost/login?next=/editor' })
    vi.stubGlobal('fetch', vi.fn(async () => res))
    await expect(stylizePhoto('p', 'ph', 'sketch')).rejects.toThrow('You are signed out. Reload the page and sign in.')
  })
})
