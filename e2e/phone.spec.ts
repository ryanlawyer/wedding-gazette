import { type Page, expect, test } from '@playwright/test'
import { login, newPaper } from './helpers'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

const tools = (page: Page) => page.getByRole('navigation', { name: 'Editor tools' })

/** A one-finger drag through CDP touch events, the way a phone delivers it. */
async function fingerDrag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  const cdp = await page.context().newCDPSession(page)
  const point = (x: number, y: number) => [{ x, y, id: 1 }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(from.x, from.y) })
  for (let i = 1; i <= 8; i++) {
    const x = from.x + ((to.x - from.x) * i) / 8
    const y = from.y + ((to.y - from.y) * i) / 8
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(x, y) })
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test('edits a paper on a phone: add, select, drag, inspect, change pages', async ({ page }) => {
  await login(page)
  await newPaper(page)
  // The dev-only Next.js badge sits over the bottom-left tool on a phone-sized screen.
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' })

  // Phone layout: bottom tools, no desktop inspector column, page fitted to the screen width.
  await expect(tools(page)).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Inspector' })).toHaveCount(0)
  const sheet = page.locator('[data-testid="canvas"] > div > div.relative').first()
  const box = (await sheet.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(390)

  // Add a headline: the sheet closes and the new box is selected on the page.
  await tools(page).getByRole('button', { name: 'Add' }).tap()
  await page.getByRole('dialog', { name: 'Add to page' }).getByRole('button', { name: 'Headline', exact: true }).tap()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const headline = page.locator('[data-block-id][data-selected="true"]')
  await expect(headline).toHaveCount(1)

  // Drag it with a finger; the Edit sheet shows the new position.
  await tools(page).getByRole('button', { name: 'Edit' }).tap()
  const x = page.getByRole('dialog', { name: 'Edit' }).getByLabel('X (in)')
  const before = Number(await x.inputValue())
  await tools(page).getByRole('button', { name: 'Edit' }).tap()
  const hb = (await headline.boundingBox())!
  const start = { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 }
  await fingerDrag(page, start, { x: start.x + 60, y: start.y + 40 })
  await tools(page).getByRole('button', { name: 'Edit' }).tap()
  await expect.poll(async () => Number(await x.inputValue())).toBeGreaterThan(before)
  await page.screenshot({ path: test.info().outputPath('phone-edit.png') })

  // Undo brings it back.
  await page.getByRole('button', { name: 'Undo' }).tap()
  await expect.poll(async () => Number(await x.inputValue())).toBe(before)
  await page.getByRole('dialog', { name: 'Edit' }).getByRole('button', { name: 'Close' }).tap()

  // Pages: step to page 2 and back.
  await expect(page.getByText(/^Page 1 of \d+$/)).toBeVisible()
  await page.getByRole('button', { name: 'Next page' }).tap()
  await expect(page.getByText(/^Page 2 of \d+$/)).toBeVisible()
  await tools(page).getByRole('button', { name: 'Pages' }).tap()
  await page.getByRole('dialog', { name: 'Pages' }).getByRole('button', { name: 'Page 1', exact: true }).tap()
  await expect(page.getByText(/^Page 1 of \d+$/)).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('phone-pages.png') })

  // More: export and share are reachable, and the work is saved.
  await tools(page).getByRole('button', { name: 'More' }).tap()
  await expect(page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: 'Export PDF' })).toBeVisible()
  // Zoomed in, the page scrolls inside the canvas and the tools stay on screen.
  await page.getByRole('dialog', { name: 'More' }).getByLabel('Zoom').selectOption('2')
  const toolsBox = (await tools(page).boundingBox())!
  expect(toolsBox.y + toolsBox.height).toBeLessThanOrEqual(844)
  await page.screenshot({ path: test.info().outputPath('phone-more.png') })
  await expect(page.getByTestId('save-state')).toHaveText('Saved', { timeout: 15_000 })
})

test('the Desk pages fit a phone screen', async ({ page }) => {
  await login(page)
  for (const path of ['/editor', '/editor/new', '/editor/settings']) {
    await page.goto(path)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: path }).toBeLessThanOrEqual(390)
    await page.screenshot({ path: test.info().outputPath(`phone${path.replaceAll('/', '-')}.png`), fullPage: true })
  }
})

test.describe('phone turned sideways', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })
  test('keeps the phone layout', async ({ page }) => {
    await login(page)
    await newPaper(page)
    await expect(tools(page)).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('complementary', { name: 'Inspector' })).toHaveCount(0)
  })
})

test.describe('small phone turned sideways', () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true })
  test('keeps the page and the tools visible with a sheet open', async ({ page }) => {
    await login(page)
    await newPaper(page)
    await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' })
    await tools(page).getByRole('button', { name: 'Edit' }).tap()
    const sheet = page.getByRole('dialog', { name: 'Edit' })
    await expect(sheet.getByRole('button', { name: 'Close' })).toBeInViewport()
    // The part of the page actually showing inside the canvas (canvas padding excluded).
    const visiblePage = await page.getByTestId('canvas').evaluate((canvas) => {
      const c = canvas.getBoundingClientRect()
      const p = canvas.querySelector('.shadow-sheet')!.getBoundingClientRect()
      return Math.min(c.bottom, p.bottom) - Math.max(c.top, p.top)
    })
    expect(visiblePage).toBeGreaterThanOrEqual(40)
    const toolsBox = (await tools(page).boundingBox())!
    expect(toolsBox.y + toolsBox.height).toBeLessThanOrEqual(320)
  })
})
