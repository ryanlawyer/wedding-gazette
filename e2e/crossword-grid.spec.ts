import { expect, test } from '@playwright/test'
import { addToPage, newPaper, signIn } from './helpers'

// The owner's crossword box on an 11 x 17 in page.
const BOX = { w: 10.25, h: 5.7 }
const WORDS = [
  'HAPPILYEVERAFTERTODAY', 'NICOLE', 'RYAN', 'WEDDING', 'CAKE', 'DANCE', 'RINGS', 'TOAST', 'VOWS', 'BOUQUET',
  'GARTER', 'TUXEDO', 'VEIL', 'CHAPEL', 'HONEYMOON', 'RECEPTION', 'BRIDESMAID', 'GROOMSMEN', 'ALTAR', 'KISS',
  'FAMILY', 'FRIENDS', 'CHAMPAGNE', 'FLOWERS', 'MUSIC', 'PARTY', 'LOVE', 'FOREVER', 'PROMISE', 'CELEBRATE',
]

test('a 21 x 21 crossword with 30 words prints with cells of at least 0.2 in', async ({ page }) => {
  test.setTimeout(120_000)
  await signIn(page)
  await newPaper(page)
  await addToPage(page, 'Crossword')
  await page.getByRole('button', { name: 'New crossword' }).click()
  await page.getByLabel('X (in)').fill('0.4')
  await page.getByLabel('Y (in)').fill('10.5')
  await page.getByLabel('Width (in)').fill(String(BOX.w))
  await page.getByLabel('Height (in)').fill(String(BOX.h))
  const words = page.getByLabel(/Words, one per line/)
  await words.fill('HAPPILYEVERAFTERTODAYPLUS: one letter too many')
  await expect(page.getByRole('alert').filter({ hasText: 'Too long' })).toContainText('left out: HAPPILYEVERAFTERTODAYPLUS')
  await words.fill(WORDS.map((w) => `${w}: clue for ${w.toLowerCase()}`).join('\n'))
  await expect(page.getByText(/left out:/)).toHaveCount(0)
  await page.getByLabel('Grid size').selectOption('21')
  await expect(page.getByLabel('Grid size')).toHaveValue('21')
  await expect(page.getByTestId('save-state')).toHaveText('Saved', { timeout: 15_000 })

  const id = page.url().split('/').pop()
  await page.goto(`/print/${id}`)
  const block = page.locator('[data-kind="crossword"]').first()
  const svg = block.locator('svg.gz-cw-grid')
  await expect(svg).toBeVisible({ timeout: 30_000 })
  const m = await svg.evaluate((el) => {
    const s = el as SVGSVGElement
    const r = s.getBoundingClientRect()
    const vb = s.viewBox.baseVal
    const box = s.closest('[data-kind="crossword"]')!.getBoundingClientRect()
    return { cellPx: Math.min(r.width / vb.width, r.height / vb.height), rows: vb.height - 0.1, boxW: box.width, svgBottom: r.bottom, boxBottom: box.bottom }
  })
  const pxPerIn = m.boxW / BOX.w
  const cellIn = m.cellPx / pxPerIn
  expect(m.rows).toBeGreaterThan(15)
  expect(cellIn).toBeGreaterThanOrEqual(0.2)
  expect(m.svgBottom).toBeLessThanOrEqual(m.boxBottom + 1)
  await block.screenshot({ path: process.env.CROSSWORD_SHOT ?? 'test-results/crossword-21-print.png' })
})
