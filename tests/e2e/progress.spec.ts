import { type Page, expect, test } from '@playwright/test'
import { sampleCity } from '../sample'
import { house, panel, seed } from './helpers'

test.use({ timezoneId: 'Europe/Berlin' })

const gym = (page: Page) => page.locator('[data-house-id="gym"]')
const task = (page: Page, name: string) => panel(page).getByRole('checkbox', { name })

/** Counts lit pixels in the image that is really shown. */
async function lightIn(page: Page): Promise<number> {
  return gym(page).locator('img').evaluate(async (image: HTMLImageElement) => {
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
    let count = 0
    for (let i = 0; i < data.length; i += 4) if (data[i] === 0xff && data[i + 1] === 0xd7 && data[i + 2] === 0x5e) count++
    return count
  })
}

test.beforeEach(async ({ page }) => {
  await seed(page, sampleCity())
})

test('finished tasks light windows, also after a reload', async ({ page }) => {
  await page.goto('/')
  await expect(house(page, 'Gym, 0 of 3 tasks done')).toBeVisible()
  await expect(house(page, 'Inbox zero, 0 of 1 task done')).toBeVisible()
  expect(await lightIn(page)).toBe(0)

  await house(page, 'Gym').click()
  await task(page, 'Legs').focus()
  await page.keyboard.press('Space')
  await expect(task(page, 'Legs')).toBeChecked()
  await expect(task(page, 'Legs')).toBeFocused()
  await expect(gym(page)).toHaveAttribute('data-lit', '3')
  const some = await lightIn(page)
  expect(some).toBeGreaterThan(0)

  await page.reload()
  await expect(house(page, 'Gym, 1 of 3 tasks done')).toBeVisible()
  expect(await lightIn(page)).toBe(some)

  await house(page, 'Gym').click()
  await task(page, 'Back').check()
  await task(page, 'Cardio').check()
  await expect(gym(page)).toHaveAttribute('data-lit', '8')
  expect(await lightIn(page)).toBeGreaterThan(some)

  await task(page, 'Legs').uncheck()
  await expect(house(page, 'Gym, 2 of 3 tasks done')).toBeVisible()
  await expect(gym(page)).toHaveAttribute('data-lit', '6')
})

test('an open page resets daily tasks at midnight and weekly tasks on Monday', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-26T23:50:00+01:00') }) // Saturday
  await page.goto('/')
  await house(page, 'Gym').click()
  await task(page, 'Legs').check()
  await task(page, 'Cardio').check()

  await page.clock.runFor('09:00')
  await expect(task(page, 'Cardio')).toBeChecked()
  await page.clock.runFor('02:00') // Sunday, 00:01
  await expect(task(page, 'Cardio')).not.toBeChecked()
  await expect(task(page, 'Legs')).toBeChecked()
  await expect(house(page, 'Gym, 1 of 3 tasks done')).toBeVisible()

  await page.clock.fastForward('23:55:00') // Sunday, 23:56
  await expect(task(page, 'Legs')).toBeChecked()
  await page.clock.runFor('05:00') // Monday, 00:01
  await expect(task(page, 'Legs')).not.toBeChecked()
  await expect(gym(page)).toHaveAttribute('data-lit', '0')
})

test('a page that becomes visible again shows the new day', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-23T20:00:00+01:00') })
  await page.goto('/')
  await house(page, 'Gym').click()
  await task(page, 'Cardio').check()
  // Moves the clock without running timers, as if the computer had been asleep.
  await page.clock.setSystemTime(new Date('2026-12-24T08:00:00+01:00'))
  await expect(task(page, 'Cardio')).toBeChecked()
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(task(page, 'Cardio')).not.toBeChecked()
})
