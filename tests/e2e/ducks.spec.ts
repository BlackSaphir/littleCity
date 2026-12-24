import { type Page, expect, test } from '@playwright/test'
import { sampleCity } from '../sample'
import { seed } from './helpers'

const ducks = (page: Page) => page.locator('.duck')
const styles = (page: Page) => ducks(page).evaluateAll((all) => all.map((e) => e.getAttribute('style')))

test.beforeEach(async ({ page }) => {
  await seed(page, sampleCity())
})

test('ducks move on the ponds and are hidden from screen readers', async ({ page }) => {
  await page.goto('/')
  await expect(ducks(page).first()).toBeVisible()
  for (const duck of await ducks(page).all()) await expect(duck).toHaveAttribute('aria-hidden', 'true')
  const before = await styles(page)
  await expect.poll(() => styles(page)).not.toEqual(before)
})

test('there is one golden duck, and it sparkles', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.duck.golden')).toHaveCount(1)
  await expect(page.locator('.golden .sparkle')).toBeVisible()
})

test('ducks keep still when reduced motion is set', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(ducks(page).first()).toBeVisible()
  const before = await styles(page)
  await page.waitForTimeout(700)
  expect(await styles(page)).toEqual(before)
})
