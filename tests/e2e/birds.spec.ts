import { type Page, expect, test } from '@playwright/test'
import { sampleCity } from '../sample'
import { house, panel, seed } from './helpers'

const flying = (page: Page) => page.locator('.bird:visible')

test.beforeEach(async ({ page }) => {
  await seed(page, sampleCity())
})

test('birds fly over the city without making it scroll further or blocking clicks', async ({ page }) => {
  await page.goto('/')
  const viewport = page.getByRole('main')
  const size = () => viewport.evaluate((e) => [e.scrollWidth, e.scrollHeight])
  const before = await size()
  await expect(flying(page).first()).toBeVisible({ timeout: 15_000 })
  const bird = page.locator('.bird').first()
  const start = await bird.getAttribute('style')
  await expect.poll(() => bird.getAttribute('style')).not.toEqual(start)
  expect(await size()).toEqual(before)
  await house(page, 'Guitar').click()
  await expect(panel(page).getByRole('heading', { name: 'Guitar' })).toBeVisible()
  await expect(page.locator('.sky')).toHaveAttribute('aria-hidden', 'true')
})

test('no birds fly when reduced motion is set', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.waitForTimeout(7000)
  await expect(flying(page)).toHaveCount(0)
})
