// @vitest-environment node
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/data/prisma'
import { POST as createConnection } from './connections/route'
import { DELETE as deleteConnection } from './connections/[id]/route'
import { POST as setPick } from './picks/route'
import { GET as getSettings } from './route'

// CI has no SETTINGS_ENCRYPTION_KEY; the test provides one so saving a key works.
beforeEach(() => vi.stubEnv('SETTINGS_ENCRYPTION_KEY', Buffer.alloc(32, 3).toString('base64')))
afterEach(() => vi.unstubAllEnvs())

// Clean up only what this test created, so running against a populated dev database is safe.
const createdIds: string[] = []
afterAll(async () => {
  await prisma.appSettings.updateMany({
    where: { id: 'app' },
    data: { writingConnectionId: null, imageConnectionId: null, visionConnectionId: null },
  })
  if (createdIds.length) await prisma.aiConnection.deleteMany({ where: { id: { in: createdIds } } })
})

const json = async (res: Response) => (await res.json()) as { success: boolean; data: Record<string, unknown> | null; error: string | null }

const post = (url: string, body: unknown) =>
  new Request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

describe('settings API (needs DATABASE_URL + running db)', () => {
  it('saves a connection with no key in the response, and clears the pick when it is deleted', async () => {
    // Save.
    const created = await json(await createConnection(post('http://x/api/settings/connections', {
      provider: 'anthropic', capability: 'text', label: 'My Claude', model: 'claude-opus-5', key: 'sk-secret-abcd',
    })))
    expect(created.success).toBe(true)
    const id = created.data!.id as string
    createdIds.push(id)
    expect(created.data).not.toHaveProperty('key')
    expect(created.data).not.toHaveProperty('keyCiphertext')
    expect(created.data!.keyLast4).toBe('abcd')

    // Read back through the API shape (no key field anywhere).
    const settings = await json(await getSettings())
    const connections = settings.data!.connections as Record<string, unknown>[]
    const mine = connections.find((c) => c.id === id)!
    expect(mine).not.toHaveProperty('keyCiphertext')
    expect(JSON.stringify(mine)).not.toContain('sk-secret')

    // Pick it for writing, then delete it — the pick clears (onDelete: SetNull).
    const picked = await json(await setPick(post('http://x/api/settings/picks', { purpose: 'writing', connectionId: id })))
    expect(picked.data!.writingConnectionId).toBe(id)

    await deleteConnection(new Request(`http://x/api/settings/connections/${id}`, { method: 'DELETE' }), { params: Promise.resolve({ id }) })

    const after = await json(await getSettings())
    expect((after.data!.settings as { writingConnectionId: string | null }).writingConnectionId).toBeNull()
    expect((after.data!.connections as { id: string }[]).some((c) => c.id === id)).toBe(false)
  })
})
