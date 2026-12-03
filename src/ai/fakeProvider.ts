import { fakeLayouts } from '@/layout/fakeLayouts'
import { fakeRearrange } from '@/layout/rearrange/fake'
import { BLOCK_CONTENT_TYPE } from '@/layout/kinds'
import { SECTION_GUIDES } from './sections'
import type { WritingProvider } from './provider'

const couple = (brief: Record<string, string>): string => brief.couple?.trim() || 'the happy couple'

/** Deterministic stand-in used in tests, e2e, and when AI_PROVIDER=fake. */
export const fakeProvider: WritingProvider = {
  async interview({ sectionKind }) {
    return { questions: [`What is the one detail about ${SECTION_GUIDES[sectionKind].label.toLowerCase()} guests should know?`, 'Who should be quoted?', 'What is the funniest thing that happened?'] }
  },
  async draft({ sectionKind, brief, answers, notes }) {
    const detail = answers.find((a) => a.answer.trim())?.answer ?? notes.trim() ?? ''
    return {
      headline: `${SECTION_GUIDES[sectionKind].label}: ${couple(brief)} Make News`,
      deck: 'Sources confirm the day went beautifully',
      byline: 'By a Staff Writer',
      dateline: '',
      body: `${couple(brief)} were the talk of the town.${detail ? ` ${detail}.` : ''}\n\nWitnesses describe the scene as joyful.`,
      pullQuote: 'The talk of the town',
    }
  },
  async rewrite({ current, instruction }) {
    return { ...current, body: `${current.body}\n\n(Rewritten: ${instruction}.)` }
  },
  async writeAd({ brief }) {
    return { headline: 'LOST: One Bachelor', body: `Answers to "${couple(brief)}". Reward: none. He has been claimed.` }
  },
  async writeExtra({ extraKind }) {
    return { title: extraKind, items: [{ label: 'Morning', text: 'Clear skies, light nerves' }, { label: 'Evening', text: 'Scattered dancing' }] }
  },
  async writeClues({ words }) {
    return { clues: words.map((w) => ({ answer: w.answer, clue: w.hint || `It spells ${w.answer.length} letters` })) }
  },
  async suggestMastheads() {
    return { names: ['The Daily Vow', 'The Wedding Tribune', 'The Newlywed Times', 'The Happily Ever Herald', 'The Aisle Gazette', 'The Evening Toast'] }
  },
  async planPaper() {
    return {
      pages: [
        { templateId: 'front-page', sections: ['front-page-lead', 'human-interest-feature', 'profile'] },
        { templateId: 'society-page', sections: ['human-interest-feature', 'profile', 'letters-to-the-editor'] },
        { templateId: 'extras', sections: ['police-blotter', 'advice-column'] },
        { templateId: 'puzzles', sections: ['sports-recap'] },
      ],
    }
  },
  async fillPage({ boxes, content }) {
    const used = new Set<string>()
    const assignments = boxes.flatMap((box) => {
      const type = BLOCK_CONTENT_TYPE[box.kind]
      const item = type ? content.find((c) => c.type === type && !used.has(c.id)) : undefined
      if (!type || !item) return []
      used.add(item.id)
      return [{ blockId: box.blockId, contentType: type, contentId: item.id }]
    })
    return { assignments }
  },
  async generateLayouts(req) {
    return fakeLayouts(req)
  },
  async rearrangePage(req) {
    return fakeRearrange(req)
  },
}
