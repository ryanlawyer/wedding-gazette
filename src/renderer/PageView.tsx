'use client'

import type { Page } from '@/domain/types'
import { BlockView, type RegisterRef } from './BlockView'

export interface PageViewProps {
  page: Page
  scale: number
  selectedBlockId?: string | null
  onSelect?: (blockId: string) => void
  registerRef?: RegisterRef
}

export function PageView({ page, scale, selectedBlockId = null, onSelect, registerRef }: PageViewProps) {
  const blocks = [...page.blocks].sort((a, b) => a.z - b.z)
  return (
    <>
      {blocks.map((block) => (
        <BlockView key={block.id} block={block} scale={scale} selected={block.id === selectedBlockId} onSelect={onSelect} registerRef={registerRef} />
      ))}
    </>
  )
}
