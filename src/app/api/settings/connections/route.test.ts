// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/settings/crypto', () => ({ hasEncryptionKey: () => true, encryptKey: vi.fn(), last4: vi.fn() }))
vi.mock('@/settings/settingsRepo', () => ({ createConnection: vi.fn() }))

import { POST } from './route'

const post = async (body: unknown) => {
  const res = await POST(new Request('http://x/api/settings/connections', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }))
  return { status: res.status, error: ((await res.json()) as { error: string }).error }
}
const valid = { provider: 'openai', capability: 'vision', label: 'Vision', model: 'gpt-x', key: 'sk-real' }

describe('POST /api/settings/connections validation', () => {
  it('says why a key was refused: a control character, or nothing but spaces', async () => {
    expect(await post({ ...valid, key: 'sk-real\t' })).toEqual({ status: 400, error: 'The key contains invalid characters.' })
    expect((await post({ ...valid, key: '   ' })).error).toBe('The key cannot be blank.')
  })
  it('names only the field for a failure that has no message of ours, and never echoes the value', async () => {
    const res = await post({ ...valid, provider: 'sk-secret-provider' })
    expect(res).toEqual({ status: 400, error: 'Invalid request: provider' })
  })
})
