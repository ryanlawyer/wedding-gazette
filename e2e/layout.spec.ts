import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createSessionToken, SESSION_COOKIE } from '../src/auth/session'
import { newPaper } from './helpers'

// Runs against the fake writing provider (AI_PROVIDER="fake"), which answers plan and fill offline.

// Sign in with a session cookie instead of the login form. The login route allows 5 attempts before a
// success resets it, and Playwright starts every spec file at once, so one more file that logs in on a
// cold dev server pushes the whole suite into 429s.
async function signIn(page: Page): Promise<void> {
  const line = readFileSync('.env', 'utf8').split(/\r?\n/).find((l) => l.startsWith('SESSION_SECRET='))
  const secret = line ? line.slice('SESSION_SECRET='.length).replace(/^"|"$/g, '') : ''
  await page.context().addCookies([{ name: SESSION_COOKIE, value: await createSessionToken(secret), domain: 'localhost', path: '/' }])
  await page.goto('/editor')
}

test('Auto-fill this page places an unplaced story into an empty box', async ({ page }) => {
  await signIn(page)
  await newPaper(page)

  // Make a story, then undo the attach: the article stays in the paper, the box goes back to empty.
  await page.getByLabel('Add block').selectOption('story')
  const box = page.locator('[data-kind="story"][data-selected="true"]')
  await expect(box).toContainText('Choose or write a story')
  await page.getByRole('button', { name: 'New story' }).click()
  await expect(box).toContainText('write it in the side panel', { timeout: 30_000 }) // an empty article is attached
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(box).toContainText('Choose or write a story')

  await page.getByRole('button', { name: 'Auto-fill this page' }).click()
  await expect(page.getByText('Placed 1 item.')).toBeVisible({ timeout: 30_000 })
  await expect(box).toContainText('write it in the side panel')
})

test('Plan the whole paper shows a preview, then replaces the pages, and Undo brings them back', async ({ page }) => {
  await signIn(page)
  await newPaper(page)
  // A new paper opens with the front page laid out; note its masthead block to tell old pages from planned ones.
  const masthead = page.locator('[data-kind="masthead"]')
  const oldId = await masthead.getAttribute('data-block-id')
  expect(oldId).toBeTruthy()

  await page.getByRole('button', { name: 'Plan the whole paper' }).click()
  const dialog = page.getByRole('dialog', { name: 'Plan the whole paper' })
  await expect(dialog.getByRole('list', { name: 'Planned pages' }).getByRole('listitem')).toHaveCount(4, { timeout: 30_000 })
  await expect(dialog.getByText('This replaces your current 4 pages. Undo brings them back.')).toBeVisible()

  await dialog.getByRole('button', { name: 'Create these pages' }).click()
  await expect(dialog).toBeHidden({ timeout: 60_000 })
  await expect(masthead).toBeVisible() // page 1 is now the planned front page
  await expect(masthead).not.toHaveAttribute('data-block-id', oldId!)
  await expect(page.locator('[data-kind="story"]').first()).toBeVisible()

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(masthead).toHaveAttribute('data-block-id', oldId!)
})
