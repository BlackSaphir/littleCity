import { type Page, expect, test } from '@playwright/test'
import { sampleCity } from '../sample'
import { panel, seed } from './helpers'

const walkers = (page: Page) => page.locator('.walker')
const positions = (page: Page) =>
  walkers(page).evaluateAll((all) => all.map((e) => `${(e as HTMLElement).style.left} ${(e as HTMLElement).style.top}`))

test.beforeEach(async ({ page }) => {
  await seed(page, sampleCity())
})

test('8 humans walk, and pause while the page is hidden', async ({ page }) => {
  await page.goto('/')
  await expect(walkers(page)).toHaveCount(8)
  const before = await positions(page)
  await expect.poll(() => positions(page)).not.toEqual(before)

  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const paused = await positions(page)
  await page.waitForTimeout(500)
  expect(await positions(page)).toEqual(paused)

  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect.poll(() => positions(page)).not.toEqual(paused)
})

test('humans stand still when reduced motion is set', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(walkers(page)).toHaveCount(8)
  await expect(walkers(page).first()).toBeVisible()
  const before = await positions(page)
  await page.waitForTimeout(700)
  expect(await positions(page)).toEqual(before)
})

test('a house can be clicked while a human stands in front of it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  // Puts a standing human on the middle of the house and above it.
  await page.evaluate(() => {
    const house = document.querySelector<HTMLElement>('[data-house-id="guitar"]')!
    const walker = document.querySelector<HTMLElement>('.walker')!
    walker.style.left = `${house.offsetLeft + 27}px`
    walker.style.top = `${house.offsetTop + 65}px`
    walker.style.zIndex = String(Number(house.style.zIndex) + 1)
  })
  const box = (await walkers(page).first().boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(panel(page).getByRole('heading', { name: 'Guitar' })).toBeVisible()
})

test('humans are hidden from screen readers', async ({ page }) => {
  await page.goto('/')
  for (const walker of await walkers(page).all()) await expect(walker).toHaveAttribute('aria-hidden', 'true')
})
