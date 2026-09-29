import { z } from 'zod'
import { SECTION_KINDS } from '@/domain/content'
import { BLOCK_KINDS, CONTENT_TYPES } from '@/domain/types'

// ---------- shared request pieces ----------
const brief = z.record(z.string(), z.string().max(2_000)).default({})

/** One line about an existing content item the model can place: enough to choose, never the full text. */
export const contentItem = z.object({
  id: z.string().max(64),
  type: z.enum(CONTENT_TYPES),
  sectionKind: z.enum(SECTION_KINDS).optional(),
  headline: z.string().max(300).optional(),
  words: z.number().int().min(0).max(100_000).optional(),
})
const content = z.array(contentItem).max(500).default([])

/** An empty (placeholder) box on the page the model may fill. */
export const pageBox = z.object({ blockId: z.string().max(64), kind: z.enum(BLOCK_KINDS) })

export const planRequest = z.object({ brief, content })
export const fillRequest = z.object({ brief, content, boxes: z.array(pageBox).max(100).default([]) })

// ---------- model outputs ----------
// templateId, sections, and contentType are left permissive here so a bad value is dropped by the
// deterministic validator with a friendly message, not rejected as "unexpected output".
export const planResult = z.object({
  pages: z.array(z.object({
    templateId: z.string().max(64),
    sections: z.array(z.string().max(64)).max(20),
  })).min(1).max(100),
})

export const fillResult = z.object({
  assignments: z.array(z.object({
    blockId: z.string().max(64),
    contentType: z.string().max(32),
    contentId: z.string().max(64),
  })).max(100),
})

export type ContentItem = z.infer<typeof contentItem>
export type PageBox = z.infer<typeof pageBox>
export type PlanRequest = z.infer<typeof planRequest>
export type FillRequest = z.infer<typeof fillRequest>
export type PlanResult = z.infer<typeof planResult>
export type FillResult = z.infer<typeof fillResult>
