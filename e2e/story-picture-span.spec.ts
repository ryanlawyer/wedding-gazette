import { expect, test } from '@playwright/test'
import sharp from 'sharp'
import { login, newPaper } from './helpers'

const picture = (): Promise<Buffer> => sharp({ create: { width: 1500, height: 1000, channels: 3, background: '#888' } }).jpeg().toBuffer()

const BODY = 'The couple met at a bus stop in the rain and have argued about the umbrella ever since.'

// Needs AI_PROVIDER="fake" in .env so the assistant answers without an API key.
test('runs a story picture across all three columns, and the choice survives a reload', async ({ page }, info) => {
  test.setTimeout(180_000)
  await login(page)
  await newPaper(page)

  const lead = page.locator('.gz-page [data-kind="story"]').first()
  await lead.click()
  await page.getByRole('button', { name: 'Write it' }).click()
  await expect(lead.locator('.gz-story-head')).toContainText('Make News', { timeout: 30_000 })

  await page.getByRole('button', { name: 'Photobook' }).click()
  const book = page.getByRole('dialog', { name: 'Photobook' })
  await book.getByLabel('Add photos').setInputFiles([{ name: 'couple.jpg', mimeType: 'image/jpeg', buffer: await picture() }])
  await expect(book.locator('ul.grid > li')).toHaveCount(1, { timeout: 60_000 })
  await book.getByRole('button', { name: 'Close' }).click()

  // A short three-column story in a tall box, so the picture can run full width with text under it.
  await lead.click()
  await page.getByLabel(/^Body/).fill([BODY, BODY, BODY].join('\n\n'))
  await page.getByLabel('Columns').fill('3')
  await page.getByLabel('Height (in)').fill('7')
  await page.getByLabel('Picture in the story').selectOption({ label: 'Photo 1500×1000' })
  await page.getByLabel('Picture side').selectOption({ label: 'Across all columns' })
  await expect(page.getByLabel('Place in text')).toHaveCount(0)
  await expect(page.getByLabel('Picture size (%)')).toHaveValue('100')

  const figure = lead.locator('.gz-inline-photo.gz-inline-span')
  await expect(figure.locator('img')).toBeVisible()
  // As wide as the story box (layout units, so the zoom does not matter), and the story still fits its box.
  const share = () => lead.locator('.gz-story').evaluate((story: HTMLElement) => {
    const f = story.querySelector<HTMLElement>('.gz-inline-span')!
    return f.offsetWidth / story.clientWidth
  })
  await expect.poll(share).toBeGreaterThan(0.98)
  expect(await share()).toBeLessThanOrEqual(1.001)
  await expect(lead.locator('.gz-story')).toHaveAttribute('data-overflow', 'false')
  // It sits under the headline and above the text.
  const order = await lead.locator('.gz-story').evaluate((story) => {
    const head = story.querySelector('.gz-story-head')!.getBoundingClientRect()
    const fig = story.querySelector('.gz-inline-span')!.getBoundingClientRect()
    const text = story.querySelector('.gz-p')!.getBoundingClientRect()
    return head.bottom <= fig.top + 1 && fig.bottom <= text.top + 1
  })
  expect(order).toBe(true)
  await expect(page.getByTestId('save-state')).toHaveText('Saved', { timeout: 15_000 })

  await page.reload()
  const again = page.locator('.gz-page [data-kind="story"]').first()
  await expect(again.locator('.gz-inline-photo.gz-inline-span img')).toBeVisible({ timeout: 30_000 })
  await again.click()
  await expect(page.getByLabel('Picture side')).toHaveValue('span')
  await again.screenshot({ path: info.outputPath('story-picture-span.png') })

  // The print page, which headless Chromium turns into the PDF, draws it the same way.
  await page.goto(`/print/${page.url().split('/').pop()}`)
  const printed = page.locator('.gz-page [data-kind="story"]').first()
  await expect(printed.locator('.gz-inline-span img')).toBeVisible({ timeout: 30_000 })
  await expect.poll(() => printed.locator('.gz-story').evaluate((story: HTMLElement) =>
    story.querySelector<HTMLElement>('.gz-inline-span')!.offsetWidth / story.clientWidth)).toBeGreaterThan(0.98)
  await expect(printed.locator('.gz-story')).toHaveAttribute('data-overflow', 'false')
})
