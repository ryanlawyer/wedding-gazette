import { describe, expect, it } from 'vitest'
import { newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { MIN_BLOCK_IN, SCREEN_DPI } from '@/domain/units'
import { commitDrag, commitResize, commitRotate, keepReachable, nudged } from './geometry'

describe('geometry', () => {
  it('commitDrag yields the same inches at zoom 0.5 and 2.0 and snaps to 1/8 in', () => {
    const half = commitDrag(1.03 * SCREEN_DPI * 0.5, 2.6 * SCREEN_DPI * 0.5, SCREEN_DPI * 0.5)
    const dbl = commitDrag(1.03 * SCREEN_DPI * 2, 2.6 * SCREEN_DPI * 2, SCREEN_DPI * 2)
    expect(half).toEqual({ xIn: 1, yIn: 2.625 })
    expect(dbl).toEqual(half)
  })
  it('commitDrag keeps negative (off-page) positions', () => {
    expect(commitDrag(-0.5 * SCREEN_DPI, -0.25 * SCREEN_DPI, SCREEN_DPI)).toEqual({ xIn: -0.5, yIn: -0.25 })
  })
  it('keepReachable limits a drag far past the top-left but keeps a full-bleed placement', () => {
    const sheet = { pageWidthIn: 11, pageHeightIn: 17, bleedIn: 0.125 }
    expect(keepReachable({ xIn: -10, yIn: -10 }, { wIn: 2, hIn: 1 }, sheet)).toEqual({ xIn: -1.625, yIn: -0.625 })
    expect(keepReachable({ xIn: 40, yIn: 40 }, { wIn: 2, hIn: 1 }, sheet)).toEqual({ xIn: 10.625, yIn: 16.625 })
    const photo = { xIn: -0.125, yIn: -0.125 }
    expect(keepReachable(photo, { wIn: 11.25, hIn: 17.25 }, sheet)).toEqual(photo)
  })
  it('commitResize snaps and clamps to the minimum size', () => {
    const r = commitResize(0.1 * SCREEN_DPI, 3.06 * SCREEN_DPI, 0.5 * SCREEN_DPI, 0.5 * SCREEN_DPI, SCREEN_DPI)
    expect(r).toEqual({ xIn: 0.5, yIn: 0.5, wIn: MIN_BLOCK_IN, hIn: 3 })
  })
  it('commitRotate normalizes into [0, 360)', () => {
    expect(commitRotate(-10)).toBe(350)
    expect(commitRotate(370.4)).toBe(10.4)
    expect(commitRotate(360)).toBe(0)
  })
  it('nudged moves by exact fractions without snapping', () => {
    const b = newBlock('ad', { xIn: 1, yIn: 1 }, sequentialIds())
    expect(nudged(b, 1 / 16, -0.25)).toEqual({ xIn: 1.0625, yIn: 0.75 })
  })
})
