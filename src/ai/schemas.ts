import { z } from 'zod'
import { AD_KINDS, EXTRA_KINDS, SECTION_KINDS } from '@/domain/content'
import { ERA_PRESETS } from '@/domain/types'
import { MAX_ANSWER_LENGTH, MIN_ANSWER_LENGTH } from '@/domain/crossword/sizes'

// ---------- model outputs ----------
export const interviewResult = z.object({ questions: z.array(z.string()).min(1).max(6) })
export const draftResult = z.object({
  headline: z.string(), deck: z.string(), byline: z.string(), dateline: z.string(), body: z.string(),
  pullQuote: z.string().nullable(),
})
export const adResult = z.object({ headline: z.string(), body: z.string() })
export const extraResult = z.object({ title: z.string(), items: z.array(z.object({ label: z.string(), text: z.string() })) })
export const cluesResult = z.object({ clues: z.array(z.object({ answer: z.string(), clue: z.string() })) })
export const mastheadsResult = z.object({ names: z.array(z.string()).min(3).max(8) })

export type InterviewResult = z.infer<typeof interviewResult>
export type DraftResult = z.infer<typeof draftResult>
export type AdResult = z.infer<typeof adResult>
export type ExtraResult = z.infer<typeof extraResult>
export type CluesResult = z.infer<typeof cluesResult>
export type MastheadsResult = z.infer<typeof mastheadsResult>

// ---------- requests ----------
const brief = z.record(z.string(), z.string().max(2_000)).default({})
const notes = z.string().max(6_000).default('')
const qa = z.array(z.object({ question: z.string().max(500), answer: z.string().max(3_000) })).max(8).default([])

export const interviewRequest = z.object({ sectionKind: z.enum(SECTION_KINDS), brief, notes })
export const draftRequest = z.object({ sectionKind: z.enum(SECTION_KINDS), brief, notes, answers: qa, targetWords: z.number().int().min(20).max(2_000).optional() })
export const rewriteRequest = z.object({
  sectionKind: z.enum(SECTION_KINDS), brief, current: draftResult,
  instruction: z.string().min(1).max(500), targetWords: z.number().int().min(20).max(2_000).optional(),
})
export const adRequest = z.object({ adKind: z.enum(AD_KINDS), brief, notes })
export const extraRequest = z.object({ extraKind: z.enum(EXTRA_KINDS), brief, notes })
export const cluesRequest = z.object({ brief, words: z.array(z.object({ answer: z.string().min(MIN_ANSWER_LENGTH).max(MAX_ANSWER_LENGTH), hint: z.string().max(200) })).min(1).max(30) })
export const mastheadsRequest = z.object({ brief, era: z.enum(ERA_PRESETS).optional() })

export type InterviewRequest = z.infer<typeof interviewRequest>
export type DraftRequest = z.infer<typeof draftRequest>
export type RewriteRequest = z.infer<typeof rewriteRequest>
export type AdRequest = z.infer<typeof adRequest>
export type ExtraRequest = z.infer<typeof extraRequest>
export type CluesRequest = z.infer<typeof cluesRequest>
export type MastheadsRequest = z.infer<typeof mastheadsRequest>
