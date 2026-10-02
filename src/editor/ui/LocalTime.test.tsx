import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LocalTime } from './LocalTime'

describe('LocalTime', () => {
  it("renders the timestamp in the viewer's own timezone", () => {
    const iso = '2026-09-30T23:30:00.000Z'
    render(<LocalTime iso={iso} />)
    const el = screen.getByText(new Date(iso).toLocaleString('en-US'))
    expect(el.tagName).toBe('TIME')
    expect(el).toHaveAttribute('datetime', iso)
  })
})
