import { z } from 'zod'
import { BLOCK_KINDS } from '@/domain/types'

// ---------- what the editor tells the model about the page ----------
/** One block as the model sees it: id, kind, geometry in inches, a short label, and its headline size. */
export const pageBlockInfo = z.object({
  id: z.string().max(64),
  kind: z.enum(BLOCK_KINDS),
  xIn: z.number(),
  yIn: z.number(),
  wIn: z.number(),
  hIn: z.number(),
  label: z.string().max(120).optional(),
  fontPt: z.number().optional(),
})

export const pageContext = z.object({
  pageWidthIn: z.number(),
  pageHeightIn: z.number(),
  safeIn: z.number(),
  blocks: z.array(pageBlockInfo).max(100),
})

/** Which saved page to screenshot, plus the block list the model may refer to by id. */
export const polishRequest = z.object({
  publicationId: z.string().max(64),
  pageNumber: z.number().int().min(1).max(500),
  context: pageContext,
})

// ---------- model output ----------
// Kind and numbers stay permissive so one odd issue is dropped by the validator with a note, not
// rejected as an "unexpected reply" that throws the whole critique away.
const optionalNumber = z.number().nullish()

export const critiqueResult = z.object({
  issues: z.array(z.object({
    blockId: z.string().max(64).nullish(),
    problem: z.string().max(400),
    fix: z.object({
      kind: z.string().max(16),
      xIn: optionalNumber,
      yIn: optionalNumber,
      wIn: optionalNumber,
      hIn: optionalNumber,
      sizePt: optionalNumber,
      targetBlockId: z.string().max(64).nullish(),
    }),
  })).max(30),
})

export type PageBlockInfo = z.infer<typeof pageBlockInfo>
export type PageContext = z.infer<typeof pageContext>
export type PolishRequest = z.infer<typeof polishRequest>
export type CritiqueResult = z.infer<typeof critiqueResult>
export type RawIssue = CritiqueResult['issues'][number]
