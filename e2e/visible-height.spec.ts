import { test, expect } from '@playwright/test'
import { visibleHeight } from './helpers'

// A static page: the helper measures what the viewer can see, not the element's own box.
test('visibleHeight counts only the part inside the viewport and every clipping ancestor', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 320 })
  await page.setContent(`
    <!doctype html>
    <style>body { margin: 0 }</style>
    <div id="whole" style="height: 100px"></div>
    <div id="clip" style="height: 150px; overflow: hidden">
      <div id="inner" style="height: 400px"></div>
      <div id="sheet" style="position: fixed; bottom: 0; left: 0; width: 100px; height: 120px"></div>
    </div>
    <div id="below" style="height: 200px"></div>
    <div id="bordered" style="position: fixed; top: 0; left: 0; width: 200px; height: 100px; border: 10px solid; overflow: hidden">
      <div id="framed" style="height: 200px"></div>
    </div>
    <div id="aside" style="position: fixed; top: 0; left: 700px; width: 50px; height: 100px"></div>
  `)
  expect(await visibleHeight(page, page.locator('#whole'))).toBe(100)
  // 400px tall, but its parent clips it to 150px.
  expect(await visibleHeight(page, page.locator('#inner'))).toBe(150)
  // Starts at 250px in a 320px-tall viewport: 70px are on screen.
  expect(await visibleHeight(page, page.locator('#below'))).toBe(70)
  // The border is not a window: only the 100px content box shows.
  expect(await visibleHeight(page, page.locator('#framed'))).toBe(100)
  // Off to the right of a 640px-wide viewport: nothing is visible.
  expect(await visibleHeight(page, page.locator('#aside'))).toBe(0)
  // A fixed sheet escapes its clipping parent: all 120px show.
  expect(await visibleHeight(page, page.locator('#sheet'))).toBe(120)
})

test('visibleHeight ignores a scroll-locked body, whose overflow clips the viewport, not the body box', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 320 })
  await page.setContent(`
    <!doctype html>
    <style>body { margin: 0; height: 40px; overflow: hidden }</style>
    <div id="content" style="height: 120px"></div>
  `)
  expect(await visibleHeight(page, page.locator('#content'))).toBe(120)
})
