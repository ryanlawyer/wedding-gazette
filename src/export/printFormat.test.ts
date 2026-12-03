import { describe, expect, it } from 'vitest'
import { parsePrintFormat, VENDOR_MARGIN_IN, vendorScale } from './printFormat'

const tabloid = { pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.375 }

describe('vendorScale', () => {
  it('shrinks an 11 x 17 page with a 0.375 in safe area to fit a 0.5 in margin', () => {
    const k = vendorScale(tabloid)
    expect(k).toBeCloseTo(10 / 10.25, 6)
    expect(k).toBeCloseTo(0.9756, 4)
  })

  it('keeps the content inside the margin on both axes', () => {
    const k = vendorScale(tabloid)
    expect((tabloid.pageWidthIn - 2 * tabloid.safeIn) * k).toBeLessThanOrEqual(tabloid.pageWidthIn - 2 * VENDOR_MARGIN_IN + 1e-9)
    expect((tabloid.pageHeightIn - 2 * tabloid.safeIn) * k).toBeLessThanOrEqual(tabloid.pageHeightIn - 2 * VENDOR_MARGIN_IN + 1e-9)
  })

  it('uses the tighter axis', () => {
    expect(vendorScale({ pageWidthIn: 8.5, pageHeightIn: 11, safeIn: 0.25 })).toBeCloseTo(7.5 / 8, 6)
  })

  it('never grows a page whose content already clears the margin', () => {
    expect(vendorScale({ ...tabloid, safeIn: 0.75 })).toBe(1)
  })
})

describe('parsePrintFormat', () => {
  it('reads "vendor" and treats anything else as the press PDF', () => {
    expect(parsePrintFormat('vendor')).toBe('vendor')
    expect(parsePrintFormat('press')).toBe('press')
    expect(parsePrintFormat(undefined)).toBe('press')
    expect(parsePrintFormat(['vendor'])).toBe('press')
  })
})
