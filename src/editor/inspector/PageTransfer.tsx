'use client'

import { useId, useState } from 'react'
import { copyBlockToPage, copyInputFor, moveBlockToPage } from '@/domain/blockTransfer'
import { getContent } from '@/domain/content'
import { findBlock } from '@/domain/doc'
import { defaultId } from '@/domain/ids'
import type { Block, BlockContent, Page } from '@/domain/types'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { Section } from './fields'

const pageLabel = (p: Page): string => (p.name ? `${p.index + 1} · ${p.name}` : `Page ${p.index + 1}`)

/** The content a copy shows: a fresh copy of its article, ad or extra; photos, the crossword and plain text are shared. */
async function contentForCopy(content: BlockContent): Promise<BlockContent> {
  if (content.type !== 'ref') return content
  const { content: map, create } = useContentStore.getState()
  const item = getContent(map, content.contentType, content.contentId)
  if (!item) throw new Error('This box’s content has not loaded yet.')
  const copy = copyInputFor(content.contentType, item)
  if (!copy) return content
  const created = await create(copy.type, copy.input)
  return { type: 'ref', contentType: content.contentType, contentId: created.id }
}

/** Copy or move the selected box to another page, at the same place and size. */
export function PageTransfer({ block }: { block: Block }) {
  const doc = useEditorStore((s) => s.doc)
  const apply = useEditorStore((s) => s.apply)
  const select = useEditorStore((s) => s.select)
  const setCurrentPage = useEditorStore((s) => s.setCurrentPage)
  const selectId = useId()
  const [picked, setPicked] = useState('')
  const [busy, setBusy] = useState(false)
  // The note belongs to the box it is about, so picking another box hides it.
  const [note, setNote] = useState({ blockId: '', text: '' })
  const setMessage = (text: string, blockId = block.id) => setNote({ blockId, text })

  const fromPageId = doc ? findBlock(doc, block.id)?.page.id : undefined
  const others = doc?.pages.filter((p) => p.id !== fromPageId) ?? []
  if (others.length === 0) return null
  const target = others.find((p) => p.id === picked) ?? others[0]

  const show = (pageId: string, blockId: string, text: string) => {
    setCurrentPage(pageId)
    select(blockId)
    setMessage(text, blockId)
  }

  const copy = async () => {
    setBusy(true)
    setMessage('')
    try {
      const content = await contentForCopy(block.content)
      const newId = defaultId()
      apply((d) => copyBlockToPage(d, block.id, target.id, content, () => newId))
      const latest = useEditorStore.getState().doc
      if (!latest || !findBlock(latest, newId)) {
        // The box or page went away while the copy was made: drop the unused new content.
        if (content !== block.content && content.type === 'ref') await useContentStore.getState().remove(content.contentType, content.contentId)
        throw new Error('the box or page is gone.')
      }
      show(target.id, newId, `Copied to ${pageLabel(target)}.`)
    } catch (err) {
      setMessage(err instanceof Error ? `Could not copy: ${err.message}` : 'Could not copy the box.')
    } finally {
      setBusy(false)
    }
  }

  const move = () => {
    apply((d) => moveBlockToPage(d, block.id, target.id))
    show(target.id, block.id, `Moved to ${pageLabel(target)}.`)
  }

  return (
    <Section title="Another page">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={selectId} className="field-label">Page</label>
        <select id={selectId} value={target.id} onChange={(e) => setPicked(e.target.value)} className="input">
          {others.map((p) => <option key={p.id} value={p.id}>{pageLabel(p)}</option>)}
        </select>
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn min-h-9! flex-1" disabled={busy} onClick={() => void copy()}>
          {busy ? 'Copying…' : 'Copy to page'}
        </button>
        <button type="button" className="btn min-h-9! flex-1" disabled={busy} onClick={move}>Move to page</button>
      </div>
      <p role="status" className="text-xs text-muted">{note.blockId === block.id ? note.text : ''}</p>
    </Section>
  )
}
