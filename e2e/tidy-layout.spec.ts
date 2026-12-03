import { expect, test, type Page } from '@playwright/test'
import { newPaper, signIn } from './helpers'

// Runs with AI_PROVIDER="fake". Tidy itself needs no AI: it measures the stories in the editor canvas.

const LONG = Array.from({ length: 14 }, (_, i) => `Paragraph ${i + 1}. The guests agreed it was the finest afternoon the town had seen in years, and the band played until the lights came up.`).join('\n\n')
const SHORT = 'A short note: the cake was lemon, and it was excellent.'

/** Create an article through the API and return its id. */
async function article(page: Page, id: string, headline: string, body: string): Promise<string> {
  const res = await page.request.post(`/api/publications/${id}/content/article`, { data: { sectionKind: 'human-interest-feature', headline, body } })
  expect(res.ok()).toBe(true)
  return ((await res.json()) as { data: { id: string } }).data.id
}

/** Replace page 1 with a story that is cut off, a photo box, and a story whose box is far too tall. */
async function setUpPage(page: Page): Promise<void> {
  const id = page.url().split('/').pop()!
  const longId = await article(page, id, 'The Long Story', LONG)
  const shortId = await article(page, id, 'The Short Story', SHORT)
  const read = async (path: string) => ((await (await page.request.get(`/api/publications/${id}/${path}`)).json()) as { data: never }).data
  // The editor may autosave meanwhile, so read the revision and retry once on a conflict.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { revision } = (await read('revision')) as { revision: number }
    const doc = (await read('doc')) as { safeIn: number; pageWidthIn: number; pages: { blocks: unknown[] }[] }
    const s = doc.safeIn
    const w = doc.pageWidthIn - 2 * s
    const box = (bid: string, kind: string, yIn: number, hIn: number, content: unknown) =>
      ({ id: `${bid}-${id}`, kind, xIn: s + 0.125, yIn, wIn: w - 0.25, hIn, rotationDeg: 0, z: 1, locked: false, style: { columns: 2 }, content })
    const blocks = [
      box('t-long', 'story', s, 2, { type: 'ref', contentType: 'article', contentId: longId }),
      box('t-photo', 'photo', s + 2.5, 3, { type: 'placeholder' }),
      box('t-short', 'story', s + 6, 6, { type: 'ref', contentType: 'article', contentId: shortId }),
    ]
    const res = await page.request.put(`/api/publications/${id}/doc`, {
      headers: { 'x-base-revision': String(revision) },
      data: { ...doc, pages: doc.pages.map((p, i) => (i === 0 ? { ...p, blocks } : p)) },
    })
    if (res.ok()) break
    expect(res.status(), await res.text()).toBe(409) // only a revision conflict is retried
  }
  await page.reload()
}

const geometry = (page: Page) => page.locator('[data-block-id^="t-"]').evaluateAll((els) =>
  els.map((e) => `${e.getAttribute('data-block-id')} ${(e as HTMLElement).style.cssText.match(/left[^;]*;\s*top[^;]*;\s*width[^;]*;\s*height[^;]*/)?.[0]}`))

test('Tidy layout fits the stories, changes no content, and one Undo restores the old layout', async ({ page }) => {
  await signIn(page)
  await newPaper(page)
  await setUpPage(page)

  const longStory = page.locator('[data-block-id^="t-long-"] .gz-story')
  await expect(longStory).toHaveAttribute('data-overflow', 'true')
  const textBefore = await page.locator('.gz-story').allInnerTexts()
  const before = await geometry(page)

  await page.getByRole('button', { name: 'Tidy layout' }).click()
  const dialog = page.getByRole('dialog', { name: 'Tidy layout' })
  const changes = dialog.getByRole('list', { name: 'Layout changes' }).getByRole('listitem')
  await expect(changes.filter({ hasText: 'The Long Story' })).toContainText('Resized')
  await expect(changes.filter({ hasText: 'The Short Story' })).toContainText('Resized')
  await dialog.getByRole('button', { name: 'Apply' }).click()
  await expect(dialog).toBeHidden()

  // No story overflows, the too-tall story got shorter, and no text changed.
  for (const story of await page.locator('.gz-story').all()) await expect(story).toHaveAttribute('data-overflow', 'false')
  const shortH = await page.locator('[data-block-id^="t-short-"]').evaluate((e) => (e as HTMLElement).offsetHeight)
  const longH = await page.locator('[data-block-id^="t-long-"]').evaluate((e) => (e as HTMLElement).offsetHeight)
  expect(shortH).toBeLessThan(longH)
  expect(await page.locator('.gz-story').allInnerTexts()).toEqual(textBefore)
  expect(await geometry(page)).not.toEqual(before)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(() => geometry(page)).toEqual(before)
})

test('Rearrange with AI proposes a new arrangement and Cancel changes nothing', async ({ page }) => {
  await signIn(page)
  await newPaper(page)
  await setUpPage(page)
  const before = await geometry(page)

  await page.getByRole('button', { name: 'Rearrange with AI' }).click()
  const dialog = page.getByRole('dialog', { name: 'Rearrange with AI' })
  await expect(dialog.getByRole('list', { name: 'Layout changes' }).getByRole('listitem').first()).toBeVisible({ timeout: 30_000 })
  await expect(dialog.getByRole('button', { name: 'Apply' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  expect(await geometry(page)).toEqual(before)
})
