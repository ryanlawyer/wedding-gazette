'use client'

import { useState } from 'react'
import type { Crossword, CrosswordWord } from '@/domain/content'
import { normalizeAnswer, place } from '@/domain/crossword/place'
import { CROSSWORD_SIZES, MAX_ANSWER_LENGTH, MIN_ANSWER_LENGTH } from '@/domain/crossword/sizes'
import type { Block } from '@/domain/types'
import { callAi } from '../assistant/aiClient'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { CheckField, Section, SelectField } from './fields'
import { useBlockEditing } from './useBlockEditing'

const SIZE_OPTIONS = CROSSWORD_SIZES.map(String)

const toText = (words: CrosswordWord[]) => words.map((w) => `${w.answer}: ${w.hint}`).join('\n')
const parseLines = (text: string, old: CrosswordWord[]): CrosswordWord[] =>
  text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 30).map((line) => {
    const at = line.indexOf(':')
    const answer = normalizeAnswer(at < 0 ? line : line.slice(0, at))
    const hint = at < 0 ? '' : line.slice(at + 1).trim()
    const prev = old.find((w) => w.answer === answer && w.hint === hint)
    return { answer, hint, ...(prev?.clue ? { clue: prev.clue } : {}) }
  }).filter((w) => w.answer.length >= MIN_ANSWER_LENGTH)
const isTooLong = (w: CrosswordWord) => w.answer.length > MAX_ANSWER_LENGTH
/** The words that can be saved; answers longer than the biggest grid are left out and shown as a warning. */
const toWords = (text: string, old: CrosswordWord[]): CrosswordWord[] => parseLines(text, old).filter((w) => !isTooLong(w))

export function CrosswordPanel({ block }: { block: Block }) {
  const { refId, setStyle, createAndAttach } = useBlockEditing(block)
  const brief = useEditorStore((s) => s.doc?.brief ?? {})
  const crosswords = useContentStore((s) => s.content.crosswords)
  const patch = useContentStore((s) => s.patch)
  const cw: Crossword | undefined = refId('crossword') ? crosswords[refId('crossword')!] : undefined
  const [text, setText] = useState(cw ? toText(cw.words) : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!cw) {
    return (
      <Section title="Crossword">
        <button type="button" className="btn self-start" onClick={() => void createAndAttach('crossword', {})}>New crossword</button>
      </Section>
    )
  }

  const tooLong = parseLines(text, cw.words).filter(isTooLong).map((w) => w.answer)
  const build = (seed: number, size = cw.size) => {
    const words = toWords(text, cw.words)
    const result = place(words.map((w) => w.answer), { size, seed })
    patch('crossword', cw.id, { words, seed, size, ...result })
  }
  const writeClues = async () => {
    const words = toWords(text, cw.words)
    setBusy(true); setError(null)
    try {
      const r = await callAi<{ clues: { answer: string; clue: string }[] }>('clues', { brief, words: words.map(({ answer, hint }) => ({ answer, hint })) })
      const clueOf = new Map(r.clues.map((c) => [normalizeAnswer(c.answer), c.clue]))
      patch('crossword', cw.id, { words: words.map((w) => ({ ...w, clue: clueOf.get(w.answer) ?? w.clue })) })
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <Section title="Crossword">
      <label htmlFor="cw-words" className="field-label">Words, one per line as ANSWER: hint (first word goes in the middle)</label>
      <textarea id="cw-words" rows={8} value={text} onChange={(e) => setText(e.target.value)} className="input font-plex"
        placeholder={'NICOLE: the bride\nRYAN: the groom'} />
      <SelectField label="Grid size" value={String(cw.size)} options={SIZE_OPTIONS} onChange={(v) => build(cw.seed, Number(v))} />
      <div className="flex flex-wrap gap-1">
        <button type="button" className="btn btn-primary" onClick={() => build(cw.seed)}>Build puzzle</button>
        <button type="button" className="btn" onClick={() => build(cw.seed + 1)}>Shuffle</button>
        <button type="button" className="btn" disabled={busy} onClick={writeClues}>{busy ? 'Writing clues…' : 'Write clues'}</button>
      </div>
      {tooLong.length > 0 && <p role="alert" className="text-xs text-bad">Too long (more than {MAX_ANSWER_LENGTH} letters), left out: {tooLong.join(', ')}</p>}
      {cw.unplaced.length > 0 &&<p className="text-xs text-warn">Could not fit: {cw.unplaced.join(', ')}. Try Shuffle, a bigger grid, or words that share letters.</p>}
      {error && <p role="alert" className="text-xs text-bad">{error}</p>}
      <CheckField label="Show answers (answer key)" checked={block.style.showAnswers === true} onChange={(v) => setStyle('showAnswers', v)} />
    </Section>
  )
}
