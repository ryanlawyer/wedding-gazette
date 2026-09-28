// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { isPublicPath } from './publicPaths'

describe('isPublicPath', () => {
  it('opens login, the login API, and the reader; guards everything else', () => {
    expect(isPublicPath('/login')).toBe(true)
    expect(isPublicPath('/api/auth/login')).toBe(true)
    expect(isPublicPath('/read/abc')).toBe(true)
    expect(isPublicPath('/read')).toBe(true)
    expect(isPublicPath('/readme')).toBe(false)
    expect(isPublicPath('/editor')).toBe(false)
    expect(isPublicPath('/api/publications')).toBe(false)
    expect(isPublicPath('/print/abc')).toBe(false)
    expect(isPublicPath('/')).toBe(false)
  })
})
