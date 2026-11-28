import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { emptyContentMap } from '@/domain/content'
import { createDoc } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { PrintDocument } from './PrintDocument'

describe('PrintDocument', () => {
  it('paints every sheet and page surface white, even when the theme paper is cream', () => {
    const doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    expect(doc.pages[0].background).toBe('paper')
    expect(doc.theme.paper).not.toBe('#ffffff')
    const { container } = render(<PrintDocument doc={doc} content={emptyContentMap()} />)
    const sheet = container.querySelector<HTMLElement>('.gz-sheet')!
    const surface = container.querySelector<HTMLElement>('[data-testid="page-surface"]')!
    expect(sheet.style.background).toBe('rgb(255, 255, 255)')
    expect(surface.style.background).toBe('rgb(255, 255, 255)')
  })
})
