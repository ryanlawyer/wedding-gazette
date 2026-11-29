import { describe, expect, it } from 'vitest'
import { isPublished } from './publicPaper'

describe('isPublished', () => {
  const now = new Date('2027-06-14T12:00:00Z')
  it('is false for a paper that was never published', () => {
    expect(isPublished(null, now)).toBe(false)
  })
  it('is true from the publish time on', () => {
    expect(isPublished(new Date('2027-06-01T00:00:00Z'), now)).toBe(true)
    expect(isPublished(now, now)).toBe(true)
  })
  it('is false for a publish time still in the future', () => {
    expect(isPublished(new Date('2027-06-15T00:00:00Z'), now)).toBe(false)
  })
})
