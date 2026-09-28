import { describe, expect, it } from 'vitest'
import { slugify } from './slug'

describe('slugify', () => {
  it('lowercases, strips punctuation, hyphenates, and appends a suffix', () => {
    expect(slugify("Ryan & Nicole's Gazette!", 'abc123')).toBe('ryan-nicoles-gazette-abc123')
  })
  it('falls back to "paper" for empty titles', () => {
    expect(slugify('   ', 'x')).toBe('paper-x')
  })
  it('generates a 6-char suffix when none is given', () => {
    expect(slugify('Hello')).toMatch(/^hello-[a-z0-9]{6}$/)
  })
})
