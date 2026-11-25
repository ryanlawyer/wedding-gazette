import { test, expect } from '@playwright/test'
import { visibleHeight } from './helpers'

// A static page: the helper measures what the viewer can see, not the element's own box.
test('visibleHeight counts only the part inside the viewport and every clipping ancestor', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 320 })
  await page.setContent(`
    <style>body { margin: 0 }</style>
    <div id="whole" style="height: 100px"></div>
    <div id="clip" style="height: 150px; overflow: hidden">
      <div id="inner" style="height: 400px"></div>
    </div>
    <div id="below" style="height: 200px"></div>
  `)
  expect(await visibleHeight(page, page.locator('#whole'))).toBe(100)
  // 400px tall, but its parent clips it to 150px.
  expect(await visibleHeight(page, page.locator('#inner'))).toBe(150)
  // Starts at 250px in a 320px-tall viewport: 70px are on screen.
  expect(await visibleHeight(page, page.locator('#below'))).toBe(70)
})
