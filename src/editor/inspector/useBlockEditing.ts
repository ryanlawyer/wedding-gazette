'use client'

import { findBlock, updateBlock } from '@/domain/doc'
import type { Block, ContentType, StyleValue } from '@/domain/types'
import type { CreatableType } from '@/domain/contentSchema'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'

/** Helpers shared by the per-kind inspector panels. */
export function useBlockEditing(block: Block) {
  const apply = useEditorStore((s) => s.apply)
  const create = useContentStore((s) => s.create)
  const setStyle = (key: string, value: StyleValue) =>
    apply((d) => {
      const current = findBlock(d, block.id)?.block
      return current ? updateBlock(d, block.id, { style: { ...current.style, [key]: value } }) : d
    })
  /** Replace the whole style at once, e.g. to remove several keys together. */
  const updateStyle = (fn: (style: Block['style']) => Block['style']) =>
    apply((d) => {
      const current = findBlock(d, block.id)?.block
      return current ? updateBlock(d, block.id, { style: fn(current.style) }) : d
    })
  const setText = (text: string) => apply((d) => updateBlock(d, block.id, { content: { type: 'text', text } }))
  const attach = (contentType: ContentType, contentId: string) =>
    apply((d) => updateBlock(d, block.id, { content: { type: 'ref', contentType, contentId } }))
  const createAndAttach = async (type: CreatableType, input: Record<string, unknown>) => {
    const item = await create(type, input)
    attach(type, item.id)
    return item
  }
  const refId = (type: ContentType): string | null =>
    block.content.type === 'ref' && block.content.contentType === type ? block.content.contentId : null
  return { setStyle, updateStyle, setText, attach, createAndAttach, refId }
}
