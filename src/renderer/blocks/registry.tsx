import type { ReactElement } from 'react'
import type { Block, BlockKind } from '@/domain/types'
import { AdBlock, CrosswordPlaceholder, ExtraBlock, PhotoBlock } from './boxBlocks'
import { HeadlineBlock, MastheadBlock, PullquoteBlock, RuleBlock, StoryBlock } from './textBlocks'

export const BLOCK_RENDERERS: Record<BlockKind, (props: { block: Block }) => ReactElement> = {
  masthead: MastheadBlock,
  headline: HeadlineBlock,
  story: StoryBlock,
  pullquote: PullquoteBlock,
  rule: RuleBlock,
  ad: AdBlock,
  extra: ExtraBlock,
  photo: PhotoBlock,
  crossword: CrosswordPlaceholder,
}
