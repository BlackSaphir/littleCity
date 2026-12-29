import { type Page, expect, test } from '@playwright/test'
import { sampleCity } from '../sample'
import { house, panel, seed } from './helpers'

const cityButton = (page: Page, name: string) => page.getByRole('group', { name: 'City' }).getByRole('button', { name })
const images = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((all) => all.map((e) => (e as HTMLImageElement).src || (e as HTMLElement).style.backgroundImage))

test('the neon city has its own houses, and is open again after a reload', async ({ page }) => {
  await seed(page, sampleCity())
  await page.goto('/')
  await house(page, 'Gym').click()
  await cityButton(page, 'Neon city').click()
  await expect(cityButton(page, 'Neon city')).toHaveAttribute('aria-pressed', 'true')
  await expect(panel(page)).toBeHidden()
  await expect(page.locator('.house')).toHaveCount(0)

  await page.getByRole('button', { name: '+ House' }).click()
  await page.getByLabel('Name').fill('Hacking')
  await page.getByRole('radio', { name: 'Corpo tower' }).check({ force: true })
  await page.getByRole('button', { name: 'Build', exact: true }).click()
  await expect(house(page, 'Hacking')).toBeVisible()
  await page.reload()
  await expect(house(page, 'Hacking')).toBeVisible()

  await cityButton(page, 'Green town').click()
  await expect(house(page, 'Hacking')).toHaveCount(0)
  await expect(page.locator('.house')).toHaveCount(7)
})

test('the same city looks different in the neon city', async ({ page }) => {
  await page.addInitScript((raw) => {
    localStorage.setItem('littlecity.v1', raw)
    localStorage.setItem('littlecity.neon.v1', raw)
  }, JSON.stringify(sampleCity()))
  await page.goto('/')
  const parts = ['.house img', '.ground', '.tree', '.walker', '.pet', '.duck:not(.golden)']
  const before = await Promise.all(parts.map((part) => images(page, part)))
  await cityButton(page, 'Neon city').click()
  const after = await Promise.all(parts.map((part) => images(page, part)))
  before.forEach((list, i) => {
    expect(list.length).toBeGreaterThan(0)
    expect(list.filter((image) => after[i].includes(image))).toEqual([])
  })
  // The click shape belongs to the new building.
  await house(page, 'Guitar').click()
  await expect(panel(page).getByRole('heading', { name: 'Guitar' })).toBeVisible()
})

test('changes that cannot be saved survive a visit to the other city', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await page.goto('/')
  await page.getByRole('button', { name: '+ House' }).click()
  await page.getByLabel('Name').fill('Gym')
  await page.keyboard.press('Enter')
  await cityButton(page, 'Neon city').click()
  await expect(page.locator('.house')).toHaveCount(0)
  await cityButton(page, 'Green town').click()
  await expect(house(page, 'Gym')).toBeVisible()
  await expect(page.getByText('Your city cannot be saved')).toBeVisible()
})
