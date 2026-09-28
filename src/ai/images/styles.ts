import type { EraPreset } from '@/domain/types'

/** The era look each paper preset asks the model to draw in (spec section 3). */
export const ERA_IMAGE_STYLE: Record<EraPreset, string> = {
  'tabloid-1970': 'a bold ink cartoon in the style of a 1970s picture tabloid',
  'weekly-1950': 'clean line-art clip art in the style of a 1950s small-town weekly',
  'broadsheet-1920': 'a wood engraving in the style of a 1920s broadsheet',
}

/** The kinds of image the Generate action can make. */
export const IMAGE_KINDS = ['illustration', 'cartoon'] as const
export type ImageKind = (typeof IMAGE_KINDS)[number]

/** The styles an uploaded photo can be redrawn into. */
export const STYLIZE_STYLES = ['sketch', 'engraving', 'cartoon'] as const
export type StylizeStyle = (typeof STYLIZE_STYLES)[number]

const STYLIZE_STYLE_TEXT: Record<StylizeStyle, string> = {
  sketch: 'a pen-and-ink sketch',
  engraving: 'a wood engraving',
  cartoon: 'a bold ink cartoon',
}

/** Print is pure black and white, and the model must never draw a real person's likeness. Appended to every prompt. */
const GUARDRAIL = 'Black ink on white, no text, no color. Never depict a realistic likeness of a real, named person.'

export function buildGeneratePrompt(kind: ImageKind, userPrompt: string, era: EraPreset): string {
  const lead = kind === 'cartoon'
    ? `A single-panel editorial cartoon: ${userPrompt}`
    : `A spot illustration: ${userPrompt}`
  return `${lead}. Draw it as ${ERA_IMAGE_STYLE[era]}. ${GUARDRAIL}`
}

export function buildStylizePrompt(style: StylizeStyle, era: EraPreset): string {
  return `Redraw this photograph as ${STYLIZE_STYLE_TEXT[style]}, in the style of ${ERA_IMAGE_STYLE[era]}. Keep the composition. ${GUARDRAIL}`
}
