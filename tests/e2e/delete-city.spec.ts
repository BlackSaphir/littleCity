import { type Page, expect, test } from '@playwright/test'
import { startCity } from '../../src/model'
import { sampleCity } from '../sample'
import { STORAGE_KEY, house, panel, seed } from './helpers'

const button = (page: Page) => page.getByRole('contentinfo').getByRole('button', { name: 'Delete city' })
const question = (page: Page) => page.getByRole('dialog', { name: 'Are you sure you want to delete your city?' })
const saved = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), STORAGE_KEY)

test('the city is deleted only after a confirmation', async ({ page }) => {
  await seed(page, sampleCity())
  await page.goto('/')
  await house(page, 'Guitar').click()

  await button(page).click()
  await expect(question(page)).toContainText('Your city (7 houses, 3 themes) and all its tasks will be deleted.')
  await question(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(button(page)).toBeFocused()
  await button(page).click()
  await page.keyboard.press('Escape')
  await expect(question(page)).toHaveCount(0)
  expect(await saved(page)).toEqual(sampleCity())

  await button(page).click()
  await question(page).getByRole('button', { name: 'Delete city' }).click()
  await expect(page.getByRole('region', { name: 'Welcome' })).toBeVisible()
  await expect(panel(page)).toBeHidden()
  await expect(page.locator('.house')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '+ House' })).toBeFocused()
  await expect(button(page)).toBeDisabled()
  expect(await saved(page)).toEqual(startCity())
  await page.reload()
  await expect(page.locator('.house')).toHaveCount(0)
})

test('a new city cannot be deleted, but one with changed themes can', async ({ page }) => {
  await seed(page, { ...startCity(), themes: startCity().themes.slice(0, 1) })
  await page.goto('/')
  await button(page).click()
  await question(page).getByRole('button', { name: 'Delete city' }).click()
  await expect(button(page)).toBeDisabled()
  expect(await saved(page)).toEqual(startCity())
})
