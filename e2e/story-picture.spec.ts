import { expect, test } from '@playwright/test'
import sharp from 'sharp'
import { login, newPaper } from './helpers'

const picture = (w = 1600, h = 1200): Promise<Buffer> => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs><radialGradient id="g"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#222"/></radialGradient></defs>
    <rect width="1600" height="1200" fill="url(#g)"/><circle cx="560" cy="520" r="260" fill="#333"/><circle cx="1060" cy="560" r="240" fill="#777"/>
  </svg>`
  return sharp(Buffer.from(svg)).jpeg().toBuffer()
}

const BODY = "The bride arrived on time, which the groom's family still calls a miracle. Guests filled the old chapel, "
  + 'and the band played the song the couple first danced to in a crowded kitchen years ago. Nobody cried, they insist.'

// Needs AI_PROVIDER="fake" in .env so the assistant answers without an API key.
test('puts two pictures inside a two-column story, and it prints with the text wrapped around each', async ({ page }, info) => {
  test.setTimeout(180_000)
  await login(page)
  await newPaper(page)

  // Write the lead with the assistant.
  const lead = page.locator('.gz-page [data-kind="story"]').first()
  await lead.click()
  await page.getByRole('button', { name: 'Write it' }).click()
  await expect(lead.locator('.gz-story-head')).toContainText('Make News', { timeout: 30_000 })

  // Add a photo to the Photobook only, so the story is the ONLY place it is used (no photo box shows it).
  await page.getByRole('button', { name: 'Photobook' }).click()
  const book = page.getByRole('dialog', { name: 'Photobook' })
  await book.getByLabel('Add photos').setInputFiles([
    { name: 'dance.jpg', mimeType: 'image/jpeg', buffer: await picture() },
    { name: 'cake.jpg', mimeType: 'image/jpeg', buffer: await picture(1200, 1600) },
  ])
  await expect(book.locator('ul.grid > li')).toHaveCount(2, { timeout: 60_000 })
  await book.getByRole('button', { name: 'Close' }).click()

  // Put it inside the lead story, on the left, half a column wide. A longer body shows the wrap.
  await lead.click()
  await page.getByLabel(/^Body/).fill(Array.from({ length: 6 }, (_, i) => `${BODY} (${i + 1})`).join('\n\n'))
  await page.getByLabel('Columns').fill('2')
  await page.getByLabel('Picture in the story').selectOption({ label: 'Photo 1600×1200' })
  await page.getByLabel('Picture side').selectOption('left')
  await page.getByLabel('Picture size (%)').fill('50')
  await expect(lead.locator('.gz-inline-photo.gz-inline-left img')).toBeVisible()

  // A second picture, further down the text: it floats after paragraph 3.
  await page.getByRole('button', { name: 'Add another picture' }).click()
  await page.getByLabel('Another picture').selectOption({ label: 'Photo 1200×1600' })
  await page.getByLabel('Place in text').nth(1).selectOption({ label: 'After paragraph 3' })
  await expect(lead.locator('.gz-inline-photo')).toHaveCount(2)
  await expect(lead.locator('.gz-p').nth(2).locator('+ .gz-inline-photo img')).toBeVisible()
  // Neither picture is clipped: each one sits wholly inside the story box.
  const inside = await lead.locator('.gz-story').evaluate((story) => {
    const box = story.getBoundingClientRect()
    return Array.from(story.querySelectorAll('.gz-inline-photo img')).map((img) => {
      const r = img.getBoundingClientRect()
      return r.height > 0 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1 && r.left >= box.left - 1 && r.right <= box.right + 1
    })
  })
  expect(inside).toEqual([true, true])
  // Picture widths as a share of the story, in layout units: a zoom change or a rotated box keeps them the same.
  const shares = () => lead.locator('.gz-story').evaluate((story: HTMLElement) =>
    Array.from(story.querySelectorAll<HTMLElement>('.gz-inline-photo')).map((f) => Math.round((f.offsetWidth / story.offsetWidth) * 100)))
  const before = await shares()
  expect(before.every((s) => s > 0)).toBe(true)
  await page.getByLabel('Zoom').selectOption('1')
  await expect.poll(shares).toEqual(before)
  await page.getByLabel('Rotate (°)').fill('90')
  await expect.poll(shares).toEqual(before)
  await page.getByLabel('Rotate (°)').fill('0')
  await expect(page.getByTestId('save-state')).toHaveText('Saved', { timeout: 15_000 })

  // A guest sees the picture in the web edition, served through the public photo route.
  await page.getByRole('button', { name: /^Share/ }).click()
  const sharePanel = page.getByRole('dialog', { name: 'Share' })
  await sharePanel.getByRole('button', { name: 'Publish web edition' }).click()
  await expect(sharePanel.getByText(/^Published on /)).toBeVisible()
  const reader = await page.context().browser()!.newPage()
  await reader.goto(await page.getByLabel('Share link').inputValue())
  const shown = reader.locator('.gz-story .gz-inline-photo.gz-inline-left img').first()
  await expect(shown).toBeVisible({ timeout: 30_000 })
  await expect.poll(() => shown.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
  // The public photo is never cached, so unpublishing hides it at once.
  const photoUrl = await shown.evaluate((img: HTMLImageElement) => img.src)
  expect((await reader.request.get(photoUrl)).headers()['cache-control']).toBe('no-store')
  await sharePanel.getByRole('button', { name: 'Unpublish' }).click()
  await expect(sharePanel.getByRole('button', { name: 'Publish web edition' })).toBeVisible()
  expect((await reader.request.get(photoUrl)).status()).toBe(404)
  await reader.close()

  // The print route shows the same floated picture inside the story text.
  const id = page.url().split('/').pop()
  await page.goto(`/print/${id}`)
  const printed = page.locator('.gz-story .gz-inline-photo.gz-inline-left img').first()
  await expect(printed).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.gz-page [data-kind="story"]').first().locator('.gz-inline-photo')).toHaveCount(2)
  await expect.poll(() => printed.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
  await page.locator('.gz-page [data-kind="story"]').first().screenshot({ path: info.outputPath('print-story-picture.png') })
})
