import { ERA_PRESETS, type EraPreset, type PublicationDoc, type Theme } from './types'

export { ERA_PRESETS }
export type { EraPreset }

export const DEFAULT_PRESET: EraPreset = 'tabloid-1970'

export const PRESET_LABELS: Record<EraPreset, { name: string; pitch: string }> = {
  'tabloid-1970': { name: '1970s picture tabloid', pitch: 'Giant condensed headlines, reversed banners, loud ads.' },
  'weekly-1950': { name: '1950s small-town weekly', pitch: 'Sturdy slab headlines, folksy society page, boxed ads.' },
  'broadsheet-1920': { name: '1920s broadsheet', pitch: 'Blackletter nameplate, stacked decks, six tight columns.' },
}

/** Values follow the reference renders in design/directions/<era>/front-page.html. */
export const THEME_PRESETS: Record<EraPreset, Theme> = {
  'tabloid-1970': {
    preset: 'tabloid-1970',
    fontMasthead: 'Libre Franklin',
    fontDisplay: 'League Gothic',
    fontBody: 'PT Serif',
    fontSans: 'Libre Franklin',
    ink: '#111111',
    paper: '#f2efe8',
    ruleWeightPt: 1.5,
    columnRules: true,
    headlineCase: 'upper',
  },
  'weekly-1950': {
    preset: 'weekly-1950',
    fontMasthead: 'Ultra',
    fontDisplay: 'Rokkitt',
    fontBody: 'Noticia Text',
    fontSans: 'Libre Franklin',
    ink: '#151515',
    paper: '#f3f0e7',
    ruleWeightPt: 1,
    columnRules: true,
    headlineCase: 'title',
  },
  'broadsheet-1920': {
    preset: 'broadsheet-1920',
    fontMasthead: 'UnifrakturMaguntia',
    fontDisplay: 'Noto Serif Variable',
    fontBody: 'Old Standard TT',
    fontSans: 'Noto Serif Variable',
    ink: '#141414',
    paper: '#f1eee6',
    ruleWeightPt: 0.5,
    columnRules: true,
    headlineCase: 'upper',
  },
}

const FALLBACKS: Record<string, string> = {
  'Libre Franklin': '"Franklin Gothic Medium", "Helvetica Neue", Arial, sans-serif',
  'League Gothic': '"Alternate Gothic No1 D", "Arial Narrow", Impact, sans-serif',
  'PT Serif': 'Georgia, "Times New Roman", serif',
  Ultra: '"Rockwell Extra Bold", Clarendon, Georgia, serif',
  Rokkitt: 'Rockwell, Memphis, Georgia, serif',
  'Noticia Text': 'Georgia, "Times New Roman", serif',
  UnifrakturMaguntia: '"Old English Text MT", "Cloister Black", serif',
  'Noto Serif Variable': '"Century Schoolbook", Century, Georgia, serif',
  'Old Standard TT': '"Century Schoolbook", Georgia, "Times New Roman", serif',
}

export function fontStack(family: string): string {
  return `"${family}", ${FALLBACKS[family] ?? 'Georgia, serif'}`
}

export function applyPreset(doc: PublicationDoc, preset: EraPreset): PublicationDoc {
  return { ...doc, theme: { ...THEME_PRESETS[preset] } }
}

export function themeCssVars(theme: Theme): Record<string, string> {
  return {
    '--gz-font-masthead': fontStack(theme.fontMasthead),
    '--gz-font-display': fontStack(theme.fontDisplay),
    '--gz-font-body': fontStack(theme.fontBody),
    '--gz-font-sans': fontStack(theme.fontSans),
    '--gz-ink': theme.ink,
    '--gz-paper': theme.paper,
    '--gz-rule': `${theme.ruleWeightPt}pt`,
    '--gz-column-rule': theme.columnRules ? `${Math.max(0.5, theme.ruleWeightPt / 2)}pt solid ${theme.ink}` : 'none',
    '--gz-headline-case': theme.headlineCase === 'upper' ? 'uppercase' : 'none',
  }
}
