export const BLOCK_KINDS = [
  'masthead', 'headline', 'story', 'photo', 'ad', 'pullquote', 'rule', 'crossword', 'extra',
] as const
export type BlockKind = (typeof BLOCK_KINDS)[number]

export const CONTENT_TYPES = ['article', 'ad', 'photo', 'crossword', 'extra'] as const
export type ContentType = (typeof CONTENT_TYPES)[number]

export type BlockContent =
  | { type: 'placeholder' }
  | { type: 'text'; text: string }
  | { type: 'ref'; contentType: ContentType; contentId: string }

export type StyleValue = string | number | boolean

export interface Block {
  id: string
  kind: BlockKind
  xIn: number
  yIn: number
  wIn: number
  hIn: number
  rotationDeg: number
  z: number
  locked: boolean
  style: Record<string, StyleValue>
  content: BlockContent
}

export type PageBackground = 'paper' | 'none'

/** Longest page name the rail will keep ("Our story", "Classifieds"). */
export const PAGE_NAME_MAX = 40

export interface Page {
  id: string
  index: number
  /** Editor-only label shown in the page rail; never reaches the public web edition. */
  name?: string
  background: PageBackground
  blocks: Block[]
}

export const ERA_PRESETS = ['tabloid-1970', 'weekly-1950', 'broadsheet-1920'] as const
export type EraPreset = (typeof ERA_PRESETS)[number]

export interface Theme {
  preset: EraPreset
  fontMasthead: string
  fontDisplay: string
  fontBody: string
  fontSans: string
  ink: string
  paper: string
  ruleWeightPt: number
  columnRules: boolean
  headlineCase: 'upper' | 'title'
}

export interface PublicationDoc {
  id: string
  slug: string
  title: string
  mastheadText: string
  pageWidthIn: number
  pageHeightIn: number
  bleedIn: number
  safeIn: number
  theme: Theme
  brief: Record<string, string>
  pages: Page[]
}
