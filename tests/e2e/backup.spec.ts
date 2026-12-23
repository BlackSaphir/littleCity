import { readFile } from 'node:fs/promises'
import { type Page, expect, test } from '@playwright/test'
import type { City } from '../../src/model'
import { sampleCity } from '../sample'
import { STORAGE_KEY, house, panel, seed } from './helpers'

const backup = (page: Page) => page.getByRole('dialog', { name: 'Backup' })
const question = (page: Page) => page.getByRole('dialog', { name: 'Replace your city?' })
const saved = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), STORAGE_KEY)

const openBackup = (page: Page) => page.getByRole('button', { name: 'Backup' }).click()

async function chooseFile(page: Page, text: string): Promise<void> {
  const chooser = page.waitForEvent('filechooser')
  await backup(page).getByRole('button', { name: 'Import city…' }).click()
  await (await chooser).setFiles({ name: 'city.json', mimeType: 'application/json', buffer: Buffer.from(text) })
}

async function exportText(page: Page): Promise<string> {
  const download = page.waitForEvent('download')
  await backup(page).getByRole('button', { name: 'Export city' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^littlecity-\d{4}-\d{2}-\d{2}\.json$/)
  return readFile(await file.path(), 'utf8')
}

const smallCity = (): City => {
  const city = sampleCity()
  return { ...city, houses: city.houses.slice(0, 1) }
}

test('an exported city can be imported in another browser', async ({ page, browser }) => {
  const city = sampleCity()
  city.houses[4].name = 'Gitarre üben 🎸'
  city.houses[4].tasks[0].doneIn = '2026-12-21'
  await seed(page, city)
  await page.goto('/')
  await openBackup(page)
  const text = await exportText(page)
  expect(JSON.parse(text)).toEqual(city)

  const other = await browser.newContext()
  const empty = await other.newPage()
  await empty.goto(page.url())
  await openBackup(empty)
  await chooseFile(empty, text)
  // A new city is replaced without a question.
  await expect(backup(empty)).toBeHidden()
  await expect(house(empty, 'Gitarre üben 🎸')).toBeVisible()
  expect(await saved(empty)).toEqual(city)
  await empty.reload()
  await expect(house(empty, 'Gitarre üben 🎸')).toBeVisible()
  await other.close()
})

test('an import asks before it replaces the city', async ({ page }) => {
  await seed(page, sampleCity())
  await page.goto('/')
  await house(page, 'Inbox zero').click()
  await openBackup(page)

  await chooseFile(page, JSON.stringify(smallCity()))
  await expect(question(page)).toContainText('Your city (7 houses, 3 themes) will be replaced by the one from the file (1 house, 3 themes).')
  await question(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(backup(page)).toBeVisible()
  expect(await saved(page)).toEqual(sampleCity())

  // The same file can be chosen again.
  await chooseFile(page, JSON.stringify(smallCity()))
  await question(page).getByRole('button', { name: 'Replace city' }).click()
  await expect(backup(page)).toBeHidden()
  await expect(house(page, 'Guitar')).toHaveCount(0)
  await expect(panel(page)).toBeHidden()
  await expect(page.getByRole('button', { name: 'Backup' })).toBeFocused()
  expect(await saved(page)).toEqual(smallCity())
})

test('changed themes without houses are not replaced without a question', async ({ page }) => {
  await seed(page, { ...sampleCity(), houses: [], themes: sampleCity().themes.slice(0, 1) })
  await page.goto('/')
  await openBackup(page)
  await chooseFile(page, JSON.stringify(smallCity()))
  await expect(question(page)).toContainText('Your city (0 houses, 1 theme)')
})

for (const [name, text] of [
  ['is not a city', '{"some": "file"}'],
  ['is too large', ' '.repeat(1_000_001) + JSON.stringify(smallCity())],
]) {
  test(`a file that ${name} changes nothing`, async ({ page }) => {
    await seed(page, sampleCity())
    await page.goto('/')
    await openBackup(page)
    await chooseFile(page, text)
    await expect(backup(page).getByRole('alert')).toContainText('Your city was not changed.')
    await expect(question(page)).toHaveCount(0)
    expect(await saved(page)).toEqual(sampleCity())
  })
}

test('the city can be exported when it cannot be saved', async ({ page }) => {
  await page.addInitScript((key) => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('full', 'QuotaExceededError')
      setItem.call(this, name, value)
    }
  }, STORAGE_KEY)
  await page.goto('/')
  await page.getByRole('button', { name: '+ House' }).click()
  await page.getByLabel('Name').fill('Gym')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Your city cannot be saved')).toBeVisible()
  await openBackup(page)
  expect(JSON.parse(await exportText(page)).houses[0].name).toBe('Gym')
})
