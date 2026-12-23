import { expect, test } from '@playwright/test'
import { sampleCity } from '../sample'
import { STORAGE_KEY, house, panel, seed } from './helpers'

const dialog = 'dialog'

test('a new user builds, edits and deletes a house', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Build your first house' })).toBeVisible()
  await page.getByRole('button', { name: 'Build a house' }).click()
  const form = page.getByRole(dialog)
  await form.getByRole('button', { name: 'Build' }).click()
  await expect(form.getByRole('alert')).toHaveText('Please enter a name.')
  await form.getByLabel('Name').fill('  Meet friends ')
  await form.getByText('Tower').click()
  await form.getByLabel('How often?').selectOption('weekly')
  await page.keyboard.press('Tab')
  await form.getByRole('button', { name: 'Build' }).click()

  await expect(panel(page).getByRole('heading', { name: 'Meet friends' })).toBeFocused()
  await expect(panel(page).getByRole('listitem')).toContainText(['Meet friendsweekly'])
  await expect(page.getByRole('heading', { name: 'Build your first house' })).toBeHidden()

  await page.reload()
  await house(page, 'Meet friends').click()
  await panel(page).getByRole('button', { name: 'Edit house' }).click()
  await expect(form.getByRole('radio', { name: 'Tower' })).toBeChecked()
  await form.getByLabel('Name').fill('Friends')
  await form.getByText('Villa').click()
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(panel(page).getByRole('heading', { name: 'Friends' })).toBeVisible()
  await expect(panel(page).getByRole('button', { name: 'Edit house' })).toBeFocused()

  await page.reload()
  await house(page, 'Friends').click()
  await panel(page).getByRole('button', { name: 'Delete house' }).click()
  await form.getByRole('button', { name: 'Cancel' }).click()
  await expect(house(page, 'Friends')).toBeVisible()
  await panel(page).getByRole('button', { name: 'Delete house' }).click()
  await form.getByRole('button', { name: 'Delete house' }).click()
  await expect(panel(page)).toBeHidden()
  await expect(page.getByRole('button', { name: '+ House' })).toBeFocused()

  await page.reload()
  await expect(page.locator('.house')).toHaveCount(0)
})

test('tasks can be added, edited and deleted', async ({ page }) => {
  await seed(page, sampleCity())
  await page.goto('/')
  const tasks = panel(page).getByRole('listitem')
  await house(page, 'Inbox zero').click()

  // The only task cannot be deleted.
  await panel(page).getByRole('button', { name: 'Edit task Inbox zero' }).click()
  await expect(panel(page).getByRole('button', { name: 'Delete', exact: true })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(panel(page).getByRole('button', { name: 'Edit task Inbox zero' })).toBeFocused()

  await panel(page).getByRole('button', { name: '+ Add task' }).click()
  await panel(page).getByLabel('New task').fill('Archive')
  await panel(page).getByLabel('How often?').selectOption('weekly')
  await panel(page).getByRole('button', { name: 'Add', exact: true }).click()
  await expect(tasks).toHaveCount(2)

  await page.reload()
  await house(page, 'Inbox zero').click()
  await expect(tasks.nth(1)).toContainText('Archiveweekly')
  await panel(page).getByRole('button', { name: 'Edit task Archive' }).click()
  await panel(page).getByRole('textbox', { name: 'Task' }).fill('Archive mail')
  await panel(page).getByLabel('How often?').selectOption('daily')
  await page.getByRole('textbox', { name: 'Task' }).press('Enter')
  await expect(tasks.nth(1)).toContainText('Archive maildaily')

  await page.reload()
  await house(page, 'Inbox zero').click()
  await expect(tasks.nth(1)).toContainText('Archive maildaily')
  await panel(page).getByRole('button', { name: 'Edit task Archive mail' }).click()
  await panel(page).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(tasks).toHaveCount(1)

  await page.reload()
  await house(page, 'Inbox zero').click()
  await expect(tasks).toHaveCount(1)
})

test('Escape closes only the dialog, not the panel behind it', async ({ page }) => {
  await seed(page, sampleCity())
  await page.goto('/')
  await house(page, 'Gym').click()
  await panel(page).getByRole('button', { name: 'Edit house' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole(dialog)).toBeHidden()
  await expect(panel(page)).toBeVisible()
})

test('a full city and a full house say why nothing can be added', async ({ page }) => {
  const city = sampleCity()
  const gym = city.houses.find((h) => h.id === 'gym')!
  gym.tasks = Array.from({ length: 8 }, (_, i) => ({ ...gym.tasks[0], id: `t${i}` }))
  while (city.houses.length < 10) city.houses.push({ ...city.houses[0], id: `extra-${city.houses.length}` })
  await seed(page, city)
  await page.goto('/')
  await expect(page.getByRole('button', { name: '+ House' })).toBeDisabled()
  await expect(page.getByText('All 10 plots are taken.')).toBeVisible()
  await house(page, 'Gym').focus()
  await page.keyboard.press('Enter')
  await expect(panel(page).getByRole('button', { name: '+ Add task' })).toHaveCount(0)
  await expect(panel(page).getByText('This house has 8 tasks')).toBeVisible()
})

test('a name containing HTML appears as plain text', async ({ page }) => {
  const name = '<img src=x onerror=alert(1)>'
  let alerted = false
  page.on('dialog', (d) => {
    alerted = true
    void d.dismiss()
  })
  await page.goto('/')
  await page.getByRole('button', { name: '+ House' }).click()
  await page.getByLabel('Name').fill(name)
  await page.keyboard.press('Enter')
  await expect(panel(page).getByRole('heading')).toHaveText(name)
  await expect(panel(page).getByRole('listitem')).toContainText([name])
  await panel(page).getByRole('button', { name: 'Delete house' }).click()
  await expect(page.getByRole(dialog)).toContainText(name)
  await expect(page.locator('img[src="x"]')).toHaveCount(0)
  expect(alerted).toBe(false)
})

test('a change in one tab appears in a second tab and keeps typed text', async ({ page, context }) => {
  await seed(page, sampleCity())
  await page.goto('/')
  const second = await context.newPage()
  await second.goto('/')
  await house(second, 'Guitar').click()
  await panel(second).getByRole('button', { name: '+ Add task' }).click()
  await panel(second).getByLabel('New task').fill('Unfinished')

  await house(page, 'Guitar').click()
  await panel(page).getByRole('button', { name: 'Edit house' }).click()
  await page.getByLabel('Name').fill('Piano')
  await page.keyboard.press('Enter')

  await expect(house(second, 'Piano')).toBeVisible()
  await expect(panel(second).getByRole('heading', { name: 'Piano' })).toBeVisible()
  await expect(panel(second).getByLabel('New task')).toHaveValue('Unfinished')
  await expect(panel(second).getByLabel('New task')).toBeFocused()
})

test('unreadable data is backed up and reported', async ({ page }) => {
  const warnings: string[] = []
  page.on('console', (message) => message.type() === 'warning' && warnings.push(message.text()))
  await seed(page, '{"houses": "secret"')
  await page.goto('/')
  await expect(page.getByText('Your saved city could not be read')).toBeVisible()
  const backups = await page.evaluate(() =>
    Object.entries(localStorage).filter(([key]) => key.startsWith('littlecity.backup.')),
  )
  expect(backups).toHaveLength(1)
  expect(backups[0][1]).toBe('{"houses": "secret"')
  expect(warnings).toEqual([`[littleCity] Saved data could not be read; backup kept as ${backups[0][0]}`])
})

test('the city stays usable when saving fails', async ({ page }) => {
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
  await expect(house(page, 'Gym')).toBeVisible()
})
