import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyContentMap, type Extra, type ExtraKind } from '@/domain/content'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import type { Block } from '@/domain/types'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { ExtraPanel } from './OtherPanels'
import { setDayField } from './WeatherDayControls'

const extra = (id: string, extraKind: ExtraKind): Extra => ({
  id, publicationId: 'p', extraKind,
  data: { title: id, items: [{ label: 'Fri Jan 15', text: 'Warm front of love' }, { label: 'Sat Jan 16', text: 'Showers', icon: 'rain', high: '70' }] },
})
const refBlock = (id: string) =>
  newBlock('extra', { content: { type: 'ref', contentType: 'extra', contentId: id } }, sequentialIds(`b-${id}`))

let blocks: Block[]

beforeEach(() => {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  blocks = [refBlock('w'), refBlock('m')]
  for (const b of blocks) doc = addBlock(doc, 'id-1', b)
  useEditorStore.getState().load(doc)
  useContentStore.getState().setAll(doc.id, { ...emptyContentMap(), extras: { w: extra('w', 'weather'), m: extra('m', 'menu') } })
})

const items = (id: string) => useContentStore.getState().content.extras[id].data.items as Record<string, unknown>[]

describe('weather day controls in the Extra panel', () => {
  it('shows one row per day with the guessed icon', () => {
    render(<ExtraPanel block={blocks[0]} />)
    expect((screen.getByLabelText('Fri Jan 15 icon') as HTMLSelectElement).value).toBe('auto')
    expect(screen.getByText('auto (hearts)')).toBeInTheDocument()
    expect((screen.getByLabelText('Sat Jan 16 icon') as HTMLSelectElement).value).toBe('rain')
    expect((screen.getByLabelText('Sat Jan 16 high') as HTMLInputElement).value).toBe('70')
  })

  it('saves a picked icon and typed temperatures, and auto removes the icon', () => {
    render(<ExtraPanel block={blocks[0]} />)
    fireEvent.change(screen.getByLabelText('Fri Jan 15 icon'), { target: { value: 'storm' } })
    fireEvent.change(screen.getByLabelText('Fri Jan 15 high'), { target: { value: '72' } })
    fireEvent.change(screen.getByLabelText('Fri Jan 15 low'), { target: { value: '58' } })
    expect(items('w')[0]).toEqual({ label: 'Fri Jan 15', text: 'Warm front of love', icon: 'storm', high: '72', low: '58' })
    fireEvent.change(screen.getByLabelText('Sat Jan 16 icon'), { target: { value: 'auto' } })
    expect(items('w')[1]).toEqual({ label: 'Sat Jan 16', text: 'Showers', high: '70' })
  })

  it('keeps icon and temperatures when the lines text is edited', () => {
    render(<ExtraPanel block={blocks[0]} />)
    fireEvent.change(screen.getByLabelText(/Lines/), { target: { value: 'Fri Jan 15: Warm front of love\nSat Jan 16: Happy tears' } })
    expect(items('w')[1]).toEqual({ label: 'Sat Jan 16', text: 'Happy tears', icon: 'rain', high: '70' })
  })

  it('warns when more lines are typed than can print', () => {
    render(<ExtraPanel block={blocks[0]} />)
    expect(screen.queryByRole('alert')).toBeNull()
    fireEvent.change(screen.getByLabelText(/Lines/), { target: { value: ['A: 1', 'B: 2', 'C: 3', 'D: 4', 'E: 5', 'F: 6'].join('\n') } })
    expect(screen.getByRole('alert')).toHaveTextContent('Only the first 5 lines print')
  })

  it('has no day controls for other extra kinds', () => {
    render(<ExtraPanel block={blocks[1]} />)
    expect(screen.queryByLabelText('Fri Jan 15 icon')).toBeNull()
  })
})

describe('setDayField', () => {
  it('returns a new array and leaves the input alone', () => {
    const before = [{ label: 'a', high: '1' }]
    const after = setDayField(before, 0, 'high', '')
    expect(after).toEqual([{ label: 'a' }])
    expect(before).toEqual([{ label: 'a', high: '1' }])
  })

  it('keeps a malformed entry in place when another day changes', () => {
    expect(setDayField([null, { label: 'Fri' }], 1, 'icon', 'sun')).toEqual([null, { label: 'Fri', icon: 'sun' }])
  })
})
