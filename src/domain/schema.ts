import { z } from 'zod'
import { BLOCK_KINDS, CONTENT_TYPES } from './types'
import { MIN_BLOCK_IN } from './units'

// zod v4 numbers reject Infinity/NaN by default, so no .finite() is needed.
const styleValue = z.union([z.string(), z.number(), z.boolean()])

export const blockContentSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('placeholder') }),
  z.object({ type: z.literal('text'), text: z.string() }),
  z.object({ type: z.literal('ref'), contentType: z.enum(CONTENT_TYPES), contentId: z.string().min(1) }),
])

export const blockSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(BLOCK_KINDS),
  xIn: z.number(),
  yIn: z.number(),
  wIn: z.number().min(MIN_BLOCK_IN),
  hIn: z.number().min(MIN_BLOCK_IN),
  rotationDeg: z.number(),
  z: z.number().int(),
  locked: z.boolean(),
  style: z.record(z.string(), styleValue),
  content: blockContentSchema,
})

export const pageSchema = z.object({
  id: z.string().min(1),
  index: z.number().int().min(0),
  background: z.enum(['paper', 'none']),
  blocks: z.array(blockSchema),
})

export const themeSchema = z.object({
  fontDisplay: z.string(),
  fontBody: z.string(),
  fontSans: z.string(),
  ink: z.string(),
  paper: z.string(),
  ruleWeightPt: z.number().positive(),
})

export const docSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  mastheadText: z.string(),
  pageWidthIn: z.number().positive(),
  pageHeightIn: z.number().positive(),
  bleedIn: z.number().min(0),
  safeIn: z.number().min(0),
  theme: themeSchema,
  brief: z.record(z.string(), z.string()),
  pages: z.array(pageSchema).min(1),
})
