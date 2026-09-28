import { describe, expect, it } from 'vitest'
import { GRID_IN, inToPx, pxToIn, roundIn, SCREEN_DPI, snapIn } from './units'

describe('units', () => {
  it('converts inches to px at 96 dpi and honours zoom', () => {
    expect(inToPx(1)).toBe(96)
    expect(inToPx(2, 0.5)).toBe(96)
    expect(inToPx(1, 2)).toBe(192)
  })
  it('converts px back to inches independent of zoom', () => {
    expect(pxToIn(96)).toBe(1)
    expect(pxToIn(96, 0.5)).toBe(2)
    expect(pxToIn(inToPx(3.375, 1.5), 1.5)).toBeCloseTo(3.375, 6)
  })
  it('snaps to the 1/8 inch grid by default', () => {
    expect(GRID_IN).toBe(0.125)
    expect(snapIn(1.06)).toBe(1)
    expect(snapIn(1.07)).toBe(1.125)
    expect(snapIn(0.3, 0.25)).toBe(0.25)
  })
  it('rounds to ten-thousandths of an inch so 1/16 nudges stay exact', () => {
    expect(roundIn(1.23456)).toBe(1.2346)
    expect(roundIn(1.0625)).toBe(1.0625)
    expect(roundIn(SCREEN_DPI / 96)).toBe(1)
  })
})
