import { describe, expect, it } from 'vitest'
import { createConnectionBody } from './schemas'

const base = { provider: 'anthropic', capability: 'text', label: 'My Claude', model: 'claude-opus-5' }

describe('settings schemas', () => {
  it('accepts a clean key', () => {
    expect(createConnectionBody.safeParse({ ...base, key: 'sk-ant-abcd1234' }).success).toBe(true)
  })

  it('rejects a key with control characters (which a provider SDK could echo in an error)', () => {
    expect(createConnectionBody.safeParse({ ...base, key: 'sk-ant-\nabcd' }).success).toBe(false)
  })

  it('rejects a blank (whitespace-only) key so it cannot overwrite a working one', () => {
    expect(createConnectionBody.safeParse({ ...base, key: '   ' }).success).toBe(false)
  })
})
