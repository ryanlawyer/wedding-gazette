'use client'

import type { ReactNode } from 'react'
import { useRender } from '../RenderContext'

/** Editing hint; renders nothing in the printed paper or the web edition. */
export function Placeholder({ children, className = 'gz-placeholder' }: { children: ReactNode; className?: string }) {
  const { mode } = useRender()
  return mode === 'edit' ? <div className={className}>{children}</div> : null
}
