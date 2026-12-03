import { z } from 'zod'
import { AD_KINDS, EXTRA_KINDS, PHOTO_SOURCES, PHOTO_TREATMENTS, SECTION_KINDS } from './content'
import { CROSSWORD_SIZES, DEFAULT_CROSSWORD_SIZE, MAX_ANSWER_LENGTH, MAX_CROSSWORD_SIZE, MIN_ANSWER_LENGTH } from './crossword/sizes'

const text = (max: number) => z.string().max(max)
const styleValue = z.union([z.string(), z.number(), z.boolean()])

export const transcriptEntrySchema = z.object({
  role: z.enum(['assistant', 'user']),
  kind: z.enum(['questions', 'answers', 'draft', 'rewrite', 'notes']),
  text: text(20_000),
  at: z.string().max(40),
})

const articleFields = {
  sectionKind: z.enum(SECTION_KINDS),
  headline: text(300).default(''),
  deck: text(500).default(''),
  byline: text(200).default(''),
  dateline: text(200).default(''),
  body: text(40_000).default(''),
  pullQuote: text(500).nullable().default(null),
  status: z.enum(['draft', 'final']).default('draft'),
  aiTranscript: z.array(transcriptEntrySchema).max(200).default([]),
}
export const articleCreateSchema = z.object(articleFields).strict()
export const articlePatchSchema = z.object({
  sectionKind: articleFields.sectionKind,
  headline: text(300), deck: text(500), byline: text(200), dateline: text(200), body: text(40_000),
  pullQuote: text(500).nullable(), status: z.enum(['draft', 'final']), aiTranscript: z.array(transcriptEntrySchema).max(200),
}).partial().strict()

const adFields = {
  adKind: z.enum(AD_KINDS),
  headline: text(200).default(''),
  body: text(4_000).default(''),
  imagePhotoId: z.string().max(64).nullable().default(null),
  style: z.record(z.string(), styleValue).default({}),
}
export const adCreateSchema = z.object(adFields).strict()
export const adPatchSchema = z.object({
  adKind: adFields.adKind, headline: text(200), body: text(4_000),
  imagePhotoId: z.string().max(64).nullable(), style: z.record(z.string(), styleValue),
}).partial().strict()

export const crosswordWordSchema = z.object({
  answer: z.string().min(MIN_ANSWER_LENGTH).max(MAX_ANSWER_LENGTH),
  hint: text(200),
  clue: text(200).optional(),
})
export const crosswordSize = z.literal(CROSSWORD_SIZES)
export const crosswordCreateSchema = z.object({
  size: crosswordSize.default(DEFAULT_CROSSWORD_SIZE),
  symmetric: z.boolean().default(true),
  seed: z.number().int().min(1).max(2 ** 31 - 1).default(1),
  words: z.array(crosswordWordSchema).max(30).default([]),
}).strict()
export const placementSchema = z.object({
  answer: z.string(), row: z.number().int().min(0), col: z.number().int().min(0),
  dir: z.enum(['across', 'down']), number: z.number().int().min(1),
})
export const crosswordPatchSchema = z.object({
  size: crosswordSize,
  symmetric: z.boolean(),
  seed: z.number().int().min(1).max(2 ** 31 - 1),
  words: z.array(crosswordWordSchema).max(30),
  grid: z.array(z.array(z.string().length(1).nullable()).max(MAX_CROSSWORD_SIZE)).max(MAX_CROSSWORD_SIZE),
  placements: z.array(placementSchema).max(30),
  unplaced: z.array(z.string()).max(30),
}).partial().strict()

export const extraCreateSchema = z.object({
  extraKind: z.enum(EXTRA_KINDS),
  data: z.record(z.string(), z.unknown()).default({}),
}).strict()
export const extraPatchSchema = z.object({ data: z.record(z.string(), z.unknown()) }).partial().strict()

export const photoPatchSchema = z.object({
  caption: text(500),
  credit: text(200),
  treatment: z.enum(PHOTO_TREATMENTS),
}).partial().strict()

/** The photo `source` field. Server-set only (photos are never created from client JSON), so it is not in the patch schema. */
export const photoSourceSchema = z.enum(PHOTO_SOURCES)

export const CREATE_SCHEMAS = {
  article: articleCreateSchema,
  ad: adCreateSchema,
  crossword: crosswordCreateSchema,
  extra: extraCreateSchema,
} as const

export const PATCH_SCHEMAS = {
  article: articlePatchSchema,
  ad: adPatchSchema,
  crossword: crosswordPatchSchema,
  extra: extraPatchSchema,
  photo: photoPatchSchema,
} as const

export type CreatableType = keyof typeof CREATE_SCHEMAS
export const CREATABLE_TYPES = Object.keys(CREATE_SCHEMAS) as CreatableType[]
