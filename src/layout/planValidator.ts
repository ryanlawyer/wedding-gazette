import { SECTION_KINDS, type SectionKind } from '@/domain/content'
import { getTemplate } from '@/domain/templates'
import type { PlanResult } from './schemas'

export const MIN_PAGES = 4
export const MAX_PAGES = 24

export interface PlanPage {
  templateId: string
  sections: SectionKind[]
}

export type PlanCheck =
  | { ok: true; pages: PlanPage[] }
  | { ok: false; error: string }

const isSection = (s: string): s is SectionKind => (SECTION_KINDS as readonly string[]).includes(s)

/**
 * One section per story box of the template: the model's choices first (extras dropped), then the
 * template's own default for any box it left out. The preview then lists exactly what gets created.
 */
function sectionsForBoxes(templateId: string, chosen: SectionKind[]): SectionKind[] {
  const defaults = (getTemplate(templateId)?.blocks ?? []).flatMap((b): SectionKind[] =>
    b.kind !== 'story' ? [] : [b.seed && 'sectionKind' in b.seed ? b.seed.sectionKind : 'editorial'])
  return [...chosen.slice(0, defaults.length), ...defaults.slice(chosen.length)]
}

/**
 * Turn the model's raw plan into a trusted list of pages, or a friendly error. Geometry is never trusted:
 * the page count must be 4–24 and a multiple of 4, every template must be real, and every section must be
 * a known section kind. Anything else asks the editor to try again.
 */
export function validatePlan(plan: PlanResult): PlanCheck {
  const count = plan.pages.length
  if (count < MIN_PAGES || count > MAX_PAGES || count % 4 !== 0) {
    return { ok: false, error: `A paper needs 4 to 24 pages in multiples of 4 (the plan had ${count}). Try again.` }
  }
  const pages: PlanPage[] = []
  for (const p of plan.pages) {
    if (!getTemplate(p.templateId)) {
      return { ok: false, error: `The plan used an unknown page layout ("${p.templateId}"). Try again.` }
    }
    for (const s of p.sections) {
      if (!isSection(s)) return { ok: false, error: `The plan used an unknown section ("${s}"). Try again.` }
    }
    pages.push({ templateId: p.templateId, sections: sectionsForBoxes(p.templateId, p.sections.filter(isSection)) })
  }
  return { ok: true, pages }
}
