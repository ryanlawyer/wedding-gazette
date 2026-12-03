import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { emptyContentMap, type Extra, type ExtraKind } from '@/domain/content'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { weatherColumns } from './blocks/WeatherExtra'
import { PageView } from './PageView'
import { RenderProvider } from './RenderContext'

const OUTLOOK = [
  { label: 'Fri Jan 15', text: 'Excitement building, a warm front of love', high: '72', low: '58' },
  { label: 'Sat Jan 16', text: 'Showers of happy tears, 100% chance of "I do"', icon: 'rain' },
  { label: 'Sun Jan 17', text: 'Newlywed glow, bright days ahead' },
]

function renderExtra(extraKind: ExtraKind, data: Record<string, unknown>, wIn = 3.75) {
  const extra: Extra = { id: 'x1', publicationId: 'p', extraKind, data }
  const block = newBlock('extra', { wIn, hIn: 2.5, content: { type: 'ref', contentType: 'extra', contentId: 'x1' } }, sequentialIds('e'))
  const base = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  const doc = addBlock(base, base.pages[0].id, block)
  const content = { ...emptyContentMap(), extras: { x1: extra } }
  return render(
    <RenderProvider value={{ doc, content, mode: 'read', photoSrc: () => '' }}>
      <PageView page={doc.pages[0]} scale={96} />
    </RenderProvider>,
  )
}

describe('weather extra', () => {
  it('draws a title bar and one panel per day with icon, date and temperatures', () => {
    const { container } = renderExtra('weather', { title: 'The Wedding Weekend Outlook', items: OUTLOOK })
    expect(screen.getByText('The Wedding Weekend Outlook')).toHaveClass('gz-wx-title')
    expect(container.querySelectorAll('.gz-wx-day')).toHaveLength(3)
    expect(screen.getByText('Fri')).toBeInTheDocument()
    expect(screen.getByText('Jan 16')).toBeInTheDocument()
    expect(screen.getByText('Hi 72° · Lo 58°')).toBeInTheDocument()
    const icons = [...container.querySelectorAll('svg.gz-wx-icon')].map((s) => s.getAttribute('data-icon'))
    expect(icons).toEqual(['hearts', 'rain', 'sun'])
    expect(screen.getByRole('img', { name: 'Love in the air' })).toBeInTheDocument()
    expect(container.querySelector('.gz-wx-stacked')).toBeNull()
  })

  it('still renders an old weather extra with plain items, and fills an empty title', () => {
    const { container } = renderExtra('weather', { title: '', items: [{ label: 'Noon', text: 'Sunny' }] })
    expect(screen.getByText('The Weather Outlook')).toBeInTheDocument()
    expect(screen.getByText('Noon')).toBeInTheDocument()
    expect(container.querySelector('svg[data-icon="sun"]')).not.toBeNull()
  })

  it('keeps a typed "Weather" title and the full forecast text', () => {
    const long = `${'Sunny '.repeat(200)}end`
    renderExtra('weather', { title: 'Weather', items: [{ label: 'Fri', text: long }] })
    expect(screen.getByText('Weather')).toHaveClass('gz-wx-title')
    expect(screen.getByText(long)).toBeInTheDocument()
  })

  it('stacks one day per row in a narrow box', () => {
    const { container } = renderExtra('weather', { title: 'Outlook', items: OUTLOOK }, 1.5)
    expect(container.querySelector('.gz-wx-stacked')).not.toBeNull()
  })

  it('leaves other extra kinds as a plain list', () => {
    const { container } = renderExtra('menu', { title: 'Menu', items: [{ label: 'Main', text: 'Cake', icon: 'sun' }] })
    expect(container.querySelector('.gz-wx')).toBeNull()
    expect(container.querySelector('svg')).toBeNull()
    expect(screen.getByText('Main').tagName).toBe('DT')
  })
})

describe('weatherColumns', () => {
  it('fits every day in a wide box and one per row in a narrow one', () => {
    expect(weatherColumns(3.75, 3)).toBe(3)
    expect(weatherColumns(3.75, 5)).toBe(3)
    expect(weatherColumns(7.5, 5)).toBe(5)
    expect(weatherColumns(1.5, 3)).toBe(1)
    expect(weatherColumns(3, 0)).toBe(1)
  })
})
