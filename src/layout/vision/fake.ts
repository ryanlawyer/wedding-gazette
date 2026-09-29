import type { CritiqueResult, PageContext } from './schemas'
import type { VisionProvider } from './types'

/**
 * Deterministic stand-in used in tests, e2e, and when AI_PROVIDER=fake. It ignores the image and reads only the
 * block list: a smaller headline, a shorter last box, and a trimmed first story, so each kind of fix shows up.
 */
export const fakeVision: VisionProvider = {
  async critiquePage(_image: Buffer, { blocks }: PageContext): Promise<CritiqueResult> {
    const issues: CritiqueResult['issues'] = []
    const headline = blocks.find((b) => b.kind === 'headline')
    if (headline) issues.push({ blockId: headline.id, problem: 'The headline is too big for its space.', fix: { kind: 'fontSize', sizePt: headline.fontPt === 72 ? 64 : 72 } })
    const last = blocks[blocks.length - 1]
    if (last && last.hIn > 0.5) issues.push({ blockId: last.id, problem: 'This box runs too close to the one above it.', fix: { kind: 'resize', wIn: last.wIn, hIn: last.hIn - 0.25 } })
    const story = blocks.find((b) => b.kind === 'story')
    if (story) issues.push({ blockId: story.id, problem: 'This story is too long for its box.', fix: { kind: 'trim' } })
    return { issues }
  },
}
