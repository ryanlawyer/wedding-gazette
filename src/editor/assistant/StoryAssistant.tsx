'use client'

import { useId, useState } from 'react'
import type { DraftResult } from '@/ai/schemas'
import type { Article } from '@/domain/content'
import type { Block } from '@/domain/types'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { Section } from '../inspector/fields'
import { callAi, entry } from './aiClient'
import { wordsThatFit } from './fit'

const REWRITES = [
  { label: 'Shorter', instruction: 'make it about 30% shorter' },
  { label: 'Longer', instruction: 'make it about 30% longer with one more concrete detail' },
  { label: 'Funnier', instruction: 'make it funnier while keeping every fact' },
  { label: 'More formal', instruction: 'make it more formal and dignified' },
]

const btn = 'rounded border px-2 py-1 text-sm disabled:opacity-50'

function Question({ q, value, onChange }: { q: string; value: string; onChange: (v: string) => void }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-0.5">
      <label htmlFor={id} className="text-xs text-neutral-700">{q}</label>
      <textarea id={id} rows={2} value={value} onChange={(e) => onChange(e.target.value)} className="rounded border px-2 py-1 text-sm" />
    </div>
  )
}

export function StoryAssistant({ block }: { block: Block }) {
  const brief = useEditorStore((s) => s.doc?.brief ?? {})
  const articles = useContentStore((s) => s.content.articles)
  const patch = useContentStore((s) => s.patch)
  const [questions, setQuestions] = useState<string[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const article: Article | undefined = block.content.type === 'ref' && block.content.contentType === 'article' ? articles[block.content.contentId] : undefined
  if (!article) return null

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label); setError(null)
    try { await fn() } catch (e) { setError((e as Error).message) } finally { setBusy(null) }
  }
  const applyDraft = (d: DraftResult, kind: 'draft' | 'rewrite', log: ReturnType<typeof entry>[]) => {
    const current = useContentStore.getState().content.articles[article.id]
    patch('article', article.id, { ...d, aiTranscript: [...current.aiTranscript, ...log, entry('assistant', kind, `${d.headline}\n\n${d.body}`)].slice(-200) })
  }
  const interview = () => run('Interview me', async () => {
    const r = await callAi<{ questions: string[] }>('interview', { sectionKind: article.sectionKind, brief, notes })
    setQuestions(r.questions)
  })
  const write = () => run('Write it', async () => {
    const qa = questions.map((q) => ({ question: q, answer: answers[q] ?? '' }))
    const d = await callAi<DraftResult>('draft', { sectionKind: article.sectionKind, brief, notes, answers: qa, targetWords: wordsThatFit(block) })
    const said = qa.filter((x) => x.answer.trim()).map((x) => `Q: ${x.question}\nA: ${x.answer}`).join('\n\n')
    applyDraft(d, 'draft', said || notes ? [entry('user', 'answers', [said, notes].filter(Boolean).join('\n\n'))] : [])
  })
  const rewrite = (label: string, instruction: string, targetWords?: number) => run(label, async () => {
    const { headline, deck, byline, dateline, body, pullQuote } = article
    const d = await callAi<DraftResult>('rewrite', { sectionKind: article.sectionKind, brief, current: { headline, deck, byline, dateline, body, pullQuote }, instruction, targetWords })
    applyDraft(d, 'rewrite', [entry('user', 'notes', instruction)])
  })

  return (
    <Section title="Writing assistant">
      <textarea aria-label="Notes for the assistant" rows={3} placeholder="Anything it should know: names, a funny moment, inside jokes…" value={notes}
        onChange={(e) => setNotes(e.target.value)} className="rounded border px-2 py-1 text-sm" />
      <div className="flex flex-wrap gap-1">
        <button type="button" className={btn} disabled={!!busy} onClick={interview}>Interview me</button>
        <button type="button" className={`${btn} bg-black text-white`} disabled={!!busy} onClick={write}>Write it</button>
      </div>
      {questions.map((q) => <Question key={q} q={q} value={answers[q] ?? ''} onChange={(v) => setAnswers((a) => ({ ...a, [q]: v }))} />)}
      {article.body && (
        <div className="flex flex-wrap gap-1">
          {REWRITES.map((r) => <button key={r.label} type="button" className={btn} disabled={!!busy} onClick={() => rewrite(r.label, r.instruction)}>{r.label}</button>)}
          <button type="button" className={btn} disabled={!!busy} onClick={() => rewrite('Fit the box', 'fit the space exactly', wordsThatFit(block))}>Fit the box</button>
        </div>
      )}
      {busy && <p className="text-xs text-neutral-500" aria-live="polite">{busy === 'Interview me' ? 'Thinking of questions…' : 'Writing…'}</p>}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </Section>
  )
}
