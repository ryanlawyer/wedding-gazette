import type { CSSProperties, ReactNode } from 'react'
import { themeCssVars } from '@/domain/themes'
import type { PageBackground, Theme } from '@/domain/types'
import { useRender } from './RenderContext'

export interface PageSurfaceProps {
  widthIn: number
  heightIn: number
  bleedIn: number
  safeIn: number
  scale: number
  theme: Theme
  background: PageBackground
  showGuides?: boolean
  children?: ReactNode
}

export function PageSurface({ widthIn, heightIn, bleedIn, safeIn, scale, theme, background, showGuides = false, children }: PageSurfaceProps) {
  // Print is pure black and white: the newsprint is the paper, so no tint on the sheet.
  const paper = useRender().mode === 'print' ? '#fff' : theme.paper
  const style = {
    ...themeCssVars(theme),
    '--gz-paper': paper,
    position: 'relative',
    width: widthIn * scale,
    height: heightIn * scale,
    background: background === 'paper' ? paper : 'transparent',
    color: theme.ink,
    // 1em = 1pt at the current zoom, so block CSS sizes type in points.
    fontSize: scale / 72,
  } as CSSProperties
  return (
    <div data-testid="page-surface" className="gz-page" data-era={theme.preset} style={style}>
      {showGuides && (
        <>
          <div aria-hidden style={{ position: 'absolute', inset: -bleedIn * scale, border: '1px dashed rgba(220,38,38,0.6)', pointerEvents: 'none' }} />
          <div aria-hidden style={{ position: 'absolute', inset: safeIn * scale, border: '1px dashed rgba(37,99,235,0.5)', pointerEvents: 'none' }} />
        </>
      )}
      {children}
    </div>
  )
}
