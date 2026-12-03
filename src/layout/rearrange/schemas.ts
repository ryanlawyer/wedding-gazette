import { z } from 'zod'
import { BLOCK_KINDS } from '@/domain/types'

/** One box on the page as the model sees it. `fixed` boxes (locked or rotated) must stay where they are. */
export const rearrangeBox = z.object({
  id: z.string().max(64),
  kind: z.enum(BLOCK_KINDS),
  xIn: z.number(),
  yIn: z.number(),
  wIn: z.number(),
  hIn: z.number(),
  fixed: z.boolean(),
  columns: z.number().int().optional(),
  headlinePt: z.number().optional(),
  words: z.number().int().min(0).max(100_000).optional(),
  label: z.string().max(120).optional(),
})

/** The page to rearrange: its size, safe area, and the boxes already on it. */
export const rearrangeRequest = z.object({
  pageWidthIn: z.number().min(1).max(60),
  pageHeightIn: z.number().min(1).max(60),
  safeIn: z.number().min(0).max(5),
  boxes: z.array(rearrangeBox).max(100),
})

// The reply holds only layout fields. Anything else the model sends is stripped by zod; numbers stay
// permissive so one bad value is dropped by the validator, not the whole reply.
const n = z.number().nullish()
export const rearrangeResult = z.object({
  boxes: z.array(z.object({
    blockId: z.string().max(64),
    xIn: n,
    yIn: n,
    wIn: n,
    hIn: n,
    columns: n,
    headlinePt: n,
  })).max(100),
})

export type RearrangeBox = z.infer<typeof rearrangeBox>
export type RearrangeRequest = z.infer<typeof rearrangeRequest>
export type RearrangeResult = z.infer<typeof rearrangeResult>
