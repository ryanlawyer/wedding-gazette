// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { checkPassphrase } from './passphrase'

describe('checkPassphrase', () => {
  it('matches exact, rejects different length and different content', () => {
    expect(checkPassphrase('open sesame', 'open sesame')).toBe(true)
    expect(checkPassphrase('open sesam', 'open sesame')).toBe(false)
    expect(checkPassphrase('open sesamf', 'open sesame')).toBe(false)
  })
})
