import { type Page, expect, test } from '@playwright/test'
import { sampleCity } from '../sample'
import { seed } from './helpers'

const pets = (page: Page) => page.locator('.pet')
const styles = (page: Page) => pets(page).evaluateAll((all) => all.map((e) => e.getAttribute('style')))

test.beforeEach(async ({ page }) => {
  await seed(page, sampleCity())
})

test('a cat and a dog roam the streets and are hidden from screen readers', async ({ page }) => {
  await page.goto('/')
  await expect(pets(page)).toHaveCount(2)
  for (const pet of await pets(page).all()) {
    await expect(pet).toBeVisible()
    await expect(pet).toHaveAttribute('aria-hidden', 'true')
    await expect(pet).toHaveCSS('pointer-events', 'none')
  }
  const before = await styles(page)
  await expect.poll(() => styles(page)).not.toEqual(before)
})

test('the pets sit still when reduced motion is set', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(pets(page).first()).toBeVisible()
  const before = await styles(page)
  await page.waitForTimeout(700)
  expect(await styles(page)).toEqual(before)
})
