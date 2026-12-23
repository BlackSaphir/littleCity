import { type Page, expect, test } from '@playwright/test'
import { sampleCity } from '../sample'
import { house, panel, seed } from './helpers'

test.beforeEach(async ({ page }) => {
  await seed(page, sampleCity())
  await page.goto('/')
})

const label = (page: Page, name: string) => page.locator('.district-label', { hasText: name })

/** Name of the district whose label is nearest to the house. */
async function nearestDistrict(page: Page, id: string): Promise<string> {
  return page.evaluate((houseId) => {
    const centre = (e: Element) => {
      const box = e.getBoundingClientRect()
      return [box.x + box.width / 2, box.y + box.height / 2]
    }
    const [x, y] = centre(document.querySelector(`[data-house-id="${houseId}"]`)!)
    const distance = (e: Element) => Math.hypot(centre(e)[0] - x, centre(e)[1] - y)
    return [...document.querySelectorAll('.district-label')].sort((a, b) => distance(a) - distance(b))[0].textContent!
  }, id)
}

test('a house moves to its new district and stays there after a reload', async ({ page }) => {
  // Labels stand at the outer edge of the city, next to the oldest house of their district.
  expect(await nearestDistrict(page, 'cooking')).not.toBe('Free time')
  const before = await page.locator('[data-house-id="cooking"]').boundingBox()
  await house(page, 'Cooking').click()
  await panel(page).getByLabel('Theme').focus()
  await panel(page).getByLabel('Theme').selectOption('Free time')
  await expect(panel(page).getByRole('heading', { name: 'Cooking' })).toBeVisible()
  await expect(panel(page).getByLabel('Theme')).toBeFocused()
  await expect(page.locator('[data-house-id="cooking"]')).toBeInViewport({ ratio: 0.99 })
  expect(await page.locator('[data-house-id="cooking"]').boundingBox()).not.toEqual(before)
  expect(await nearestDistrict(page, 'cooking')).toBe('Free time')

  await page.reload()
  expect(await nearestDistrict(page, 'cooking')).toBe('Free time')
  await house(page, 'Cooking').click()
  await expect(panel(page).getByLabel('Theme')).toHaveValue('free')
})

test('a moved house scrolls into view on a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await page.getByRole('button', { name: 'Zoom 3x' }).click()
  await house(page, 'Inbox zero').focus()
  await page.keyboard.press('Enter')
  await panel(page).getByLabel('Theme').selectOption('Free time')
  const wrapper = (await page.locator('[data-house-id="inbox"]').boundingBox())!
  const view = (await page.getByRole('main').boundingBox())!
  // The view may be lower than a house at 3x, so only the width must fit completely.
  expect(wrapper.x).toBeGreaterThanOrEqual(view.x - 1)
  expect(wrapper.x + wrapper.width).toBeLessThanOrEqual(view.x + view.width + 1)
  expect(wrapper.y < view.y + view.height && wrapper.y + wrapper.height > view.y).toBe(true)
})

test('the house dialog offers all themes and Unassigned', async ({ page }) => {
  await page.getByRole('button', { name: '+ House' }).click()
  const theme = page.getByRole('dialog').getByLabel('Theme')
  await expect(theme.getByRole('option')).toHaveText(['Work', 'Free time', 'Health', 'Unassigned'])
  await page.getByLabel('Name').fill('Garden')
  await theme.selectOption('Unassigned')
  await page.getByRole('button', { name: 'Build', exact: true }).click()
  await expect(label(page, 'Unassigned')).toBeVisible()
  await expect(panel(page).getByLabel('Theme')).toHaveValue('')
})

test('themes can be added, renamed, recoloured and deleted', async ({ page }) => {
  await page.getByRole('button', { name: 'Themes' }).click()
  const dialog = page.getByRole('dialog', { name: 'Themes' })
  await dialog.getByRole('button', { name: '+ Add theme' }).click()
  await dialog.getByLabel('New theme').fill('work')
  await page.keyboard.press('Enter')
  await expect(dialog.getByRole('alert')).toHaveText('There is already a district called "work".')
  await dialog.getByLabel('New theme').fill('Home')
  await page.keyboard.press('Enter')
  await expect(label(page, 'Home')).toBeAttached()

  await dialog.getByRole('button', { name: 'Edit theme Free time' }).click()
  await dialog.getByRole('textbox', { name: 'Theme' }).fill('Hobbies')
  await dialog.getByRole('radio', { name: 'Pink' }).check({ force: true })
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(label(page, 'Hobbies')).toHaveCSS('border-bottom-color', 'rgb(217, 120, 171)')

  await dialog.getByRole('button', { name: 'Delete theme Hobbies' }).click()
  const confirm = page.getByRole('dialog', { name: 'Delete theme?' })
  await expect(confirm).toContainText('Its 2 houses will move to Unassigned')
  await confirm.getByRole('button', { name: 'Delete theme' }).click()
  await expect(confirm).toBeHidden()
  await expect(label(page, 'Hobbies')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('button', { name: 'Themes' })).toBeFocused()

  await page.reload()
  const names = await page.locator('.district-label').allTextContents()
  expect(names.sort()).toEqual(['Health', 'Home', 'Unassigned', 'Work'])
  await house(page, 'Guitar').click()
  await expect(panel(page).getByLabel('Theme')).toHaveValue('')
  await expect(panel(page).getByRole('listitem')).toHaveCount(2)
})

test('Escape in a theme form closes only the form', async ({ page }) => {
  await page.getByRole('button', { name: 'Themes' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Edit theme Work' }).click()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Edit theme Work' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})
