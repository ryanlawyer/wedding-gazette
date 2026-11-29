import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyContentMap, type Extra } from '@/domain/content'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import type { Block } from '@/domain/types'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { ExtraPanel, itemsToText, textToItems } from './OtherPanels'

const extra = (id: string, items: { label: string; text: string }[]): Extra => ({
  id, publicationId: 'p', extraKind: 'weather', data: { title: id, items },
})
const refBlock = (id: string) =>
  newBlock('extra', { content: { type: 'ref', contentType: 'extra', contentId: id } }, sequentialIds(`b-${id}`))

let blocks: Block[]

beforeEach(() => {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  blocks = [refBlock('e1'), refBlock('e2')]
  for (const b of blocks) doc = addBlock(doc, 'id-1', b)
  useEditorStore.getState().load(doc)
  useContentStore.getState().setAll(doc.id, {
    ...emptyContentMap(),
    extras: { e1: extra('e1', []), e2: extra('e2', [{ label: 'Sat', text: 'Sunny' }]) },
  })
})

const lines = () => screen.getByLabelText(/Lines/) as HTMLTextAreaElement
const savedItems = (id: string) => useContentStore.getState().content.extras[id].data.items

describe('ExtraPanel lines field', () => {
  it('keeps a single typed letter in the field', () => {
    render(<ExtraPanel block={blocks[0]} />)
    fireEvent.change(lines(), { target: { value: 'M' } })
    expect(lines().value).toBe('M')
  })

  it('keeps a typed line, Enter, and a second line, and saves two items', () => {
    render(<ExtraPanel block={blocks[0]} />)
    fireEvent.change(lines(), { target: { value: 'Sat: Sunny' } })
    fireEvent.change(lines(), { target: { value: 'Sat: Sunny\n' } })
    expect(lines().value).toBe('Sat: Sunny\n')
    fireEvent.change(lines(), { target: { value: 'Sat: Sunny\nSun: Rain' } })
    expect(lines().value).toBe('Sat: Sunny\nSun: Rain')
    expect(savedItems('e1')).toEqual([{ label: 'Sat', text: 'Sunny' }, { label: 'Sun', text: 'Rain' }])
  })

  it('shows the lines of a different extra when the selection changes', () => {
    const { rerender } = render(<ExtraPanel block={blocks[0]} />)
    fireEvent.change(lines(), { target: { value: 'typed' } })
    rerender(<ExtraPanel block={blocks[1]} />)
    expect(lines().value).toBe('Sat: Sunny')
  })
})

describe('textToItems and itemsToText', () => {
  it('splits at the first colon and space, so a time stays in the label', () => {
    expect(textToItems('3:30 p.m.: Ceremony')).toEqual([{ label: '3:30 p.m.', text: 'Ceremony' }])
  })

  it('keeps a line with no ": " as text with an empty label', () => {
    expect(textToItems('Just a line')).toEqual([{ label: '', text: 'Just a line' }])
  })

  it('writes an item with an empty label without a leading ": "', () => {
    expect(itemsToText([{ label: '', text: 'Just a line' }, { label: 'Sat', text: 'Sunny' }])).toBe('Just a line\nSat: Sunny')
  })

  it('round trips items', () => {
    const items = [{ label: '3:30 p.m.', text: 'Ceremony' }, { label: '', text: 'Cake after' }]
    expect(textToItems(itemsToText(items))).toEqual(items)
  })
})
