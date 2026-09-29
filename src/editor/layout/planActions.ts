'use client'

import type { PublicationDoc } from '@/domain/types'
import { articlesToCreate, buildPlanDoc } from '@/layout/planBuild'
import { validatePlan, type PlanPage } from '@/layout/planValidator'
import type { PlanResult } from '@/layout/schemas'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { fitNote, fitStories } from './fitStories'
import { callLayout, contentItems } from './layoutClient'

/** Ask the model for a plan and validate it. Throws a friendly message when the plan is unusable. */
export async function requestPlan(): Promise<PlanPage[]> {
  const doc = useEditorStore.getState().doc
  if (!doc) throw new Error('Open a paper first.')
  const raw = await callLayout<PlanResult>('plan', { brief: doc.brief, content: contentItems(useContentStore.getState().content) })
  const checked = validatePlan(raw)
  if (!checked.ok) throw new Error(checked.error)
  return checked.pages
}

const storyBlockIds = (doc: PublicationDoc): string[] =>
  doc.pages.flatMap((p) => p.blocks).filter((b) => b.kind === 'story' && b.content.type === 'ref').map((b) => b.id)

/**
 * Replace the paper's pages with the plan. Missing articles are created first (nothing already in the
 * content store is removed), then the new pages are placed and auto-filled as ONE editor step, so one
 * Undo brings the old pages back. Fitting story text runs after and, like the Fit button, is not part of it.
 */
export async function createPlannedPages(pages: PlanPage[]): Promise<string> {
  const { create } = useContentStore.getState()
  for (const sectionKind of articlesToCreate(pages, useContentStore.getState().content)) await create('article', { sectionKind })

  const content = useContentStore.getState().content
  useEditorStore.getState().apply((d) => buildPlanDoc(d, pages, content))
  const doc = useEditorStore.getState().doc
  return doc ? fitNote(await fitStories(storyBlockIds(doc))) : ''
}
