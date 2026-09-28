import type { Block } from '@/domain/types'
import { BLOCK_RENDERERS } from './blocks/registry'

export function BlockBody({ block }: { block: Block }) {
  const Renderer = BLOCK_RENDERERS[block.kind]
  return <Renderer block={block} />
}
