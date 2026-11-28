import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_THEME } from '@/domain/doc'
import { PageSurface } from './PageSurface'
import { RenderProvider } from './RenderContext'
import { emptyContentMap } from '@/domain/content'
import type { RenderMode } from './RenderContext'

const base = { widthIn: 11, heightIn: 17, bleedIn: 0.125, safeIn: 0.375, scale: 96, theme: DEFAULT_THEME }

const inMode = (mode: RenderMode) => (
  <RenderProvider value={{ doc: null, content: emptyContentMap(), mode, photoSrc: () => '' }}>
    <PageSurface {...base} background="paper" />
  </RenderProvider>
)

describe('PageSurface', () => {
  it('uses the theme paper color on screen (edit and read)', () => {
    for (const mode of ['edit', 'read'] as const) {
      const { unmount } = render(inMode(mode))
      const el = screen.getByTestId('page-surface')
      expect(el).toHaveStyle({ background: DEFAULT_THEME.paper })
      expect(el.style.getPropertyValue('--gz-paper')).toBe(DEFAULT_THEME.paper)
      unmount()
    }
  })
  it('is pure white in print, including the --gz-paper variable', () => {
    render(inMode('print'))
    const el = screen.getByTestId('page-surface')
    expect(el).toHaveStyle({ background: '#fff' })
    expect(el.style.getPropertyValue('--gz-paper')).toBe('#fff')
  })
  it('paints paper and ink from the theme at true size', () => {
    render(<PageSurface {...base} background="paper" />)
    const el = screen.getByTestId('page-surface')
    expect(el).toHaveStyle({ width: '1056px', height: '1632px', color: DEFAULT_THEME.ink })
    expect(el.style.background).not.toBe('transparent')
  })
  it('draws bleed and safe guides only when asked', () => {
    const { container, rerender } = render(<PageSurface {...base} background="none" />)
    expect(container.querySelectorAll('[aria-hidden]')).toHaveLength(0)
    expect(screen.getByTestId('page-surface').style.background).toBe('transparent')
    rerender(<PageSurface {...base} background="none" showGuides />)
    const [bleed, safe] = container.querySelectorAll<HTMLElement>('[aria-hidden]')
    expect(bleed.style.inset).toBe('-12px')
    expect(safe.style.inset).toBe('36px')
  })
})
