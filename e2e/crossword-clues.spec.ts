import { expect, test } from '@playwright/test'
import { addToPage, newPaper, signIn } from './helpers'

// The owner's page-4 crossword box: wide and short, so the clue area is two text columns.
const BOX = { w: 10.25, h: 6.25 }
const WORDS = [
  'NICOLE', 'RYAN', 'WEDDING', 'CAKE', 'DANCE', 'RINGS', 'TOAST', 'VOWS', 'BOUQUET', 'GARTER',
  'TUXEDO', 'VEIL', 'CHAPEL', 'HONEYMOON', 'RECEPTION', 'BRIDESMAID', 'GROOMSMEN', 'ALTAR', 'KISS', 'FAMILY',
]

test('a crossword Down heading sits directly above its first Down clue', async ({ page }) => {
  test.setTimeout(120_000)
  await signIn(page)
  await newPaper(page)
  await addToPage(page, 'Crossword')
  await page.getByRole('button', { name: 'New crossword' }).click()
  await page.getByLabel('X (in)').fill('0.4')
  await page.getByLabel('Y (in)').fill('10.5')
  await page.getByLabel('Width (in)').fill(String(BOX.w))
  await page.getByLabel('Height (in)').fill(String(BOX.h))
  await page.getByLabel(/Words, one per line/).fill(WORDS.map((w) => `${w}: clue for ${w.toLowerCase()}`).join('\n'))
  await page.getByLabel('Grid size').selectOption('21')
  await expect(page.getByTestId('save-state')).toHaveText('Saved', { timeout: 15_000 })

  const id = page.url().split('/').pop()
  await page.goto(`/print/${id}`)
  const block = page.locator('[data-kind="crossword"]').first()
  await expect(block.locator('svg.gz-cw-grid')).toBeVisible({ timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
  // Trim the Across list one clue at a time so the column break lands at every height around the Down heading.
  const bad = await block.evaluate((el) => {
    const [across, down] = Array.from(el.querySelectorAll('.gz-clues'))
    const head = down.querySelector('.gz-clues-head')!
    const first = down.querySelector('p')!
    const lineHeight = parseFloat(getComputedStyle(first).lineHeight)
    const failures: string[] = []
    for (let i = 0; i < 40; i++) {
      const h = head.getBoundingClientRect()
      const f = first.getBoundingClientRect()
      const gap = f.top - h.bottom
      if (Math.abs(h.left - f.left) > 2 || gap < -1 || gap > lineHeight) failures.push(`pad ${i}: head x${h.left | 0} y${h.bottom | 0}, first x${f.left | 0} y${f.top | 0}`)
      const ps = across.querySelectorAll('p')
      if (ps.length > 1) ps[ps.length - 1].remove()
    }
    return failures
  })
  expect(bad).toEqual([])
})
