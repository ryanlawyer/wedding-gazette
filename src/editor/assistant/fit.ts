import type { Block } from '@/domain/types'

/** About 9.5 pt body type: roughly 13 words per square inch after gutters, minus the headline band. */
const WORDS_PER_SQ_IN = 13

export function wordsThatFit(block: Block): number {
  const headlineIn = Number(block.style.headSizePt ?? 36) / 72 * 1.4 + 0.4
  const bodyArea = Math.max(0, block.wIn * (block.hIn - headlineIn))
  return Math.min(2000, Math.max(20, Math.round((bodyArea * WORDS_PER_SQ_IN) / 10) * 10))
}
