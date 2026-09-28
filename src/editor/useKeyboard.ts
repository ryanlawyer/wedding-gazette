'use client'

import { useEffect } from 'react'
import { duplicateBlock, findBlock, removeBlock, updateBlock } from '@/domain/doc'
import type { PublicationDoc } from '@/domain/types'
import { NUDGE_BIG_IN, NUDGE_IN } from '@/domain/units'
import { nudged } from './geometry'
import { useEditorStore } from './store'

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
}

const isTyping = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null
  if (!el || typeof el.closest !== 'function') return false
  return !!el.closest('input, textarea, select, [contenteditable="true"]')
}

const nudge = (id: string, dx: number, dy: number) => (d: PublicationDoc) => {
  const found = findBlock(d, id)
  return found ? updateBlock(d, id, nudged(found.block, dx, dy)) : d
}

function handleHistory(e: KeyboardEvent): boolean {
  const mod = e.ctrlKey || e.metaKey
  const k = e.key.toLowerCase()
  if (!mod || (k !== 'z' && k !== 'y')) return false
  e.preventDefault()
  const { undo, redo } = useEditorStore.getState()
  if (k === 'y' || e.shiftKey) redo()
  else undo()
  return true
}

function handleBlockKeys(e: KeyboardEvent): void {
  const { doc, selectedBlockId: id, apply } = useEditorStore.getState()
  if (!doc || !id) return
  const block = findBlock(doc, id)?.block
  if (!block) return
  const mod = e.ctrlKey || e.metaKey
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); apply((d) => duplicateBlock(d, id)); return }
  if (block.locked) return
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); apply((d) => removeBlock(d, id)); return }
  const arrow = ARROWS[e.key]
  if (!arrow) return
  e.preventDefault()
  const step = e.shiftKey ? NUDGE_BIG_IN : NUDGE_IN
  apply(nudge(id, arrow[0] * step, arrow[1] * step))
}

export function useKeyboard(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      if (handleHistory(e)) return
      handleBlockKeys(e)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
