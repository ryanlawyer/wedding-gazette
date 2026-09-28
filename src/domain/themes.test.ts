import { describe, expect, it } from 'vitest'
import { createDoc } from './doc'
import { sequentialIds } from './ids'
import { docSchema, themeSchema } from './schema'
import { applyPreset, DEFAULT_PRESET, ERA_PRESETS, THEME_PRESETS, themeCssVars } from './themes'

describe('theme presets', () => {
  it('ships the three eras with the 1970s tabloid as default', () => {
    expect(ERA_PRESETS).toEqual(['tabloid-1970', 'weekly-1950', 'broadsheet-1920'])
    expect(DEFAULT_PRESET).toBe('tabloid-1970')
    expect(createDoc({ slug: 's', title: 'T' }, sequentialIds()).theme.preset).toBe('tabloid-1970')
  })
  it('uses only black, white, and grays for ink and paper', () => {
    for (const t of Object.values(THEME_PRESETS)) {
      for (const hex of [t.ink, t.paper]) {
        const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
        expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(12)
      }
    }
  })
  it('applyPreset swaps the theme without mutating the doc', () => {
    const doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    const next = applyPreset(doc, 'broadsheet-1920')
    expect(next.theme).toEqual(THEME_PRESETS['broadsheet-1920'])
    expect(doc.theme.preset).toBe('tabloid-1970')
  })
  it('fills new theme fields for rows saved before presets existed', () => {
    const legacy = { fontDisplay: 'A', fontBody: 'B', fontSans: 'C', ink: '#111111', paper: '#f2efe8', ruleWeightPt: 0.75 }
    expect(themeSchema.parse(legacy)).toMatchObject({ preset: 'tabloid-1970', columnRules: true, headlineCase: 'upper' })
    const doc = { ...createDoc({ slug: 's', title: 'T' }, sequentialIds()), theme: legacy }
    expect(docSchema.safeParse(doc).success).toBe(true)
  })
  it('exposes theme values as CSS variables with font fallbacks', () => {
    const vars = themeCssVars(THEME_PRESETS['weekly-1950'])
    expect(vars['--gz-font-masthead']).toMatch(/^"Ultra", /)
    expect(vars['--gz-font-body']).toMatch(/serif$/)
    expect(vars['--gz-ink']).toBe(THEME_PRESETS['weekly-1950'].ink)
    expect(vars['--gz-rule']).toBe(`${THEME_PRESETS['weekly-1950'].ruleWeightPt}pt`)
  })
})
