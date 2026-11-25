import { type Locator, type Page, expect } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { createSessionToken, SESSION_COOKIE } from '../src/auth/session'

/** A setting from `.env` when it has one, else from the process environment (CI writes no `.env`). */
export function envValue(name: string): string {
  const line = existsSync('.env') ? readFileSync('.env', 'utf8').split(/\r?\n/).find((l) => l.startsWith(`${name}=`)) : undefined
  return line ? line.slice(name.length + 1).replace(/^"|"$/g, '') : (process.env[name] ?? '')
}

export const passphrase = (): string => envValue('EDITOR_PASSPHRASE')

/**
 * Signs in with a session cookie instead of the login form. The login route allows 5 attempts per
 * 15 minutes, so specs that sign in this way keep the suite clear of 429s.
 */
export async function signIn(page: Page): Promise<void> {
  const token = await createSessionToken(envValue('SESSION_SECRET'))
  await page.context().addCookies([{ name: SESSION_COOKIE, value: token, domain: 'localhost', path: '/' }])
  await page.goto('/editor')
}

export async function login(page: Page): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('Editor passphrase').fill(passphrase())
  await page.getByRole('button', { name: 'Enter' }).click()
  await expect(page).toHaveURL(/\/editor$/, { timeout: 30_000 })
}

export async function newPaper(page: Page, couple = 'Ryan and Nicole'): Promise<void> {
  await page.getByRole('link', { name: 'Start a new paper' }).click()
  await page.getByLabel('The couple').fill(`${couple} ${Date.now()}`)
  await page.getByLabel('Masthead').fill('The Daily Vow')
  await page.getByRole('button', { name: 'Create my paper' }).click()
  await expect(page).toHaveURL(/\/editor\/(?!new)[^/]+$/, { timeout: 30_000 })
}

/** Presses one of the "Add to page" buttons, e.g. `addToPage(page, 'Headline')`. */
export async function addToPage(page: Page, label: string): Promise<void> {
  await page.getByRole('group', { name: 'Add to page' }).getByRole('button', { name: label, exact: true }).click()
}

/**
 * Saves the open paper from outside the editor, the way the connector does:
 * a PUT of the whole doc with the current saved revision, using the page's session cookies.
 */
export async function changeOutOfBand(page: Page, title: string): Promise<void> {
  const id = page.url().split('/').pop()
  const read = async (path: string) => ((await (await page.request.get(`/api/publications/${id}/${path}`)).json()) as { data: never }).data
  const { revision } = (await read('revision')) as { revision: number }
  const doc = (await read('doc')) as { title: string }
  const res = await page.request.put(`/api/publications/${id}/doc`, {
    headers: { 'x-base-revision': String(revision) },
    data: { ...doc, title },
  })
  expect(res.ok()).toBe(true)
}

/**
 * How many CSS px of the element's height a viewer can actually see: its box intersected with
 * the viewport and with the inner (padding) box of every ancestor that clips its overflow.
 * The walk stops at a position: fixed element, whose ancestors do not clip it. Not handled:
 * transforms on ancestors, fixed elements contained by an ancestor (#38), and absolute elements
 * under a static clipping parent (#39). Zero when nothing of it is on screen. Assert this, not
 * `boundingBox()`, when a layout fix must keep something on screen at a given viewport.
 */
export async function visibleHeight(page: Page, locator: Locator): Promise<number> {
  return locator.evaluate((el) => {
    const box = el.getBoundingClientRect()
    let [top, bottom] = [Math.max(box.top, 0), Math.min(box.bottom, window.innerHeight)]
    let [left, right] = [Math.max(box.left, 0), Math.min(box.right, window.innerWidth)]
    const root = getComputedStyle(document.documentElement)
    for (let c: Element = el, a = el.parentElement; a && a !== document.documentElement; c = a, a = a.parentElement) {
      if (getComputedStyle(c).position === 'fixed') break
      const style = getComputedStyle(a)
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue
      // The body's overflow moves to the viewport when the root's is visible on both axes (a scroll-locked page).
      if (a === document.body && root.overflowX === 'visible' && root.overflowY === 'visible') continue
      const outer = a.getBoundingClientRect()
      const innerTop = outer.top + a.clientTop
      const innerLeft = outer.left + a.clientLeft
      if (style.overflowY !== 'visible') [top, bottom] = [Math.max(top, innerTop), Math.min(bottom, innerTop + a.clientHeight)]
      if (style.overflowX !== 'visible') [left, right] = [Math.max(left, innerLeft), Math.min(right, innerLeft + a.clientWidth)]
    }
    return right <= left ? 0 : Math.max(0, Math.round(bottom - top))
  })
}
