import { z } from 'zod'
import { DEFAULT_PRESET, THEME_PRESETS } from './themes'
import { BLOCK_KINDS, CONTENT_TYPES, ERA_PRESETS, PAGE_NAME_MAX } from './types'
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
  name: z.string().trim().min(1).max(PAGE_NAME_MAX).optional(),
  background: z.enum(['paper', 'none']),
  blocks: z.array(blockSchema),
})

// New fields carry defaults so theme JSON saved before presets existed still parses.
const themeObject = z.object({
  preset: z.enum(ERA_PRESETS).default('tabloid-1970'),
  fontMasthead: z.string().max(80).default('Libre Franklin'),
  fontDisplay: z.string().max(80),
  fontBody: z.string().max(80),
  fontSans: z.string().max(80),
  ink: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  paper: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  ruleWeightPt: z.number().positive().max(12),
  columnRules: z.boolean().default(true),
  headlineCase: z.enum(['upper', 'title']).default('upper'),
})

/** Themes saved before era presets existed are upgraded to the default preset. */
export const themeSchema = z.preprocess(
  (v) => (v && typeof v === 'object' && !('preset' in v) ? THEME_PRESETS[DEFAULT_PRESET] : v),
  themeObject,
)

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
