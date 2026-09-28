'use client'

import { type CSSProperties, type MouseEvent, useCallback } from 'react'
import type { Block } from '@/domain/types'
import { BlockBody } from './BlockBody'

export type RegisterRef = (blockId: string, el: HTMLDivElement | null) => void

export interface BlockViewProps {
  block: Block
  scale: number
  selected?: boolean
  onSelect?: (blockId: string) => void
  registerRef?: RegisterRef
}

export function blockStyle(block: Block, scale: number): CSSProperties {
  return {
    position: 'absolute',
    left: block.xIn * scale,
    top: block.yIn * scale,
    width: block.wIn * scale,
    height: block.hIn * scale,
    transform: `rotate(${block.rotationDeg}deg)`,
    transformOrigin: 'center center',
    zIndex: block.z,
    fontSize: scale * 0.16,
  }
}

export function BlockView({ block, scale, selected = false, onSelect, registerRef }: BlockViewProps) {
  const id = block.id
  const ref = useCallback((el: HTMLDivElement | null) => registerRef?.(id, el), [registerRef, id])
  const handleMouseDown = (e: MouseEvent) => {
    if (!onSelect) return
    e.stopPropagation()
    onSelect(id)
  }
  return (
    <div
      data-block-id={id}
      data-testid={`block-${id}`}
      data-selected={selected ? 'true' : 'false'}
      data-kind={block.kind}
      ref={ref}
      style={blockStyle(block, scale)}
      onMouseDown={handleMouseDown}
      className={selected ? 'outline outline-1 outline-blue-500' : undefined}
    >
      <BlockBody block={block} />
    </div>
  )
}
