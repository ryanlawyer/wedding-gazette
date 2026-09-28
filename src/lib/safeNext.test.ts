// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { safeNext } from './safeNext'

describe('safeNext', () => {
  it('keeps same-origin paths', () => {
    expect(safeNext('/editor/abc')).toBe('/editor/abc')
    expect(safeNext('/editor?x=1')).toBe('/editor?x=1')
  })
  it('falls back to /editor for anything that could leave the site', () => {
    for (const bad of [null, '', 'https://evil.com', '//evil.com', '/\\evil.com', '/\tevil.com', '/\t/evil.com', '\\\\evil.com', 'javascript:alert(1)', '/%5Cevil.com']) {
      expect(safeNext(bad)).toBe('/editor')
    }
  })
})
