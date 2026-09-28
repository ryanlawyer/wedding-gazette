import { PRESET_LABELS } from '@/domain/themes'
import { AD_GUIDES, EXTRA_GUIDES, SECTION_GUIDES } from './sections'
import type { AdRequest, CluesRequest, DraftRequest, ExtraRequest, InterviewRequest, MastheadsRequest, RewriteRequest } from './schemas'

export const SYSTEM_PROMPT = `You write for a one-issue keepsake newspaper handed to guests at a wedding.
Write like a real newspaper: tight, concrete, specific, with short paragraphs and no cliches.
Dignified sections are warm and lightly witty. Comic sections are deadpan: report small personal things as major news with a straight face.
Only use facts the couple gave you. Where a fact is missing, keep it general rather than inventing names, dates, places, or events. Never mock anyone unkindly.
Separate body paragraphs with a blank line. Plain text only: no markdown, no emoji.`

const facts = (brief: Record<string, string>): string => {
  const lines = Object.entries(brief).filter(([, v]) => v?.trim()).map(([k, v]) => `- ${k}: ${v.trim()}`)
  return lines.length ? `Facts about the couple and the wedding:\n${lines.join('\n')}` : 'No facts about the couple yet.'
}

const section = (kind: DraftRequest['sectionKind']): string => {
  const g = SECTION_GUIDES[kind]
  return `Section: ${g.label} (${g.tone} tone, about ${g.words} words).\nWhat it covers: ${g.focus}`
}

const block = (label: string, text: string): string => (text.trim() ? `${label}:\n${text.trim()}` : '')
const join = (...parts: string[]): string => parts.filter(Boolean).join('\n\n')

export function interviewPrompt(r: InterviewRequest): string {
  return join(section(r.sectionKind), facts(r.brief), block('Notes from the editor', r.notes),
    'Ask 3 to 5 short, specific questions whose answers would give this piece its best details. Do not ask for facts already listed.')
}

export function draftPrompt(r: DraftRequest): string {
  const answers = r.answers.filter((a) => a.answer.trim()).map((a) => `Q: ${a.question}\nA: ${a.answer}`).join('\n\n')
  const length = r.targetWords ? `Write about ${r.targetWords} words for the body.` : ''
  return join(section(r.sectionKind), facts(r.brief), block('Interview answers', answers), block('Notes from the editor', r.notes), length,
    'Write the piece. Give a headline, a one-sentence deck, a byline in newspaper style, an optional dateline, the body, and a pull quote taken from the body (or null).')
}

export function rewritePrompt(r: RewriteRequest): string {
  const current = `Headline: ${r.current.headline}\nDeck: ${r.current.deck}\nByline: ${r.current.byline}\n\n${r.current.body}`
  const length = r.targetWords ? `The body must be about ${r.targetWords} words.` : ''
  return join(section(r.sectionKind), facts(r.brief), block('Current version', current), `Rewrite it: ${r.instruction}.`, length,
    'Return the full piece in the same fields.')
}

export function adPrompt(r: AdRequest): string {
  return join(`Ad: ${AD_GUIDES[r.adKind]} Comic, deadpan tone.`, facts(r.brief), block('Notes from the editor', r.notes),
    'Give a short headline and the ad copy (paragraphs separated by a blank line).')
}

export function extraPrompt(r: ExtraRequest): string {
  return join(`Box: ${EXTRA_GUIDES[r.extraKind]}`, facts(r.brief), block('Notes from the editor', r.notes),
    'Give a short title and the lines as label/text pairs.')
}

export function cluesPrompt(r: CluesRequest): string {
  const words = r.words.map((w) => `- ${w.answer.toUpperCase()}${w.hint ? ` (hint: ${w.hint})` : ''}`).join('\n')
  return join(facts(r.brief), `Write one crossword clue for each answer. Keep clues short and fair; personal clues are welcome.\n${words}`,
    'Return the answers exactly as given.')
}

export function mastheadsPrompt(r: MastheadsRequest): string {
  const era = r.era ? `The paper is styled as a ${PRESET_LABELS[r.era].name}.` : ''
  return join(facts(r.brief), era, 'Suggest 6 newspaper masthead names for this wedding paper, mixing classic ("The ___ Gazette") and playful ones. Keep each under 30 characters.')
}
