import { type Page, expect, test } from '@playwright/test'
import { house, panel } from './helpers'

const box = (page: Page, name: string) => panel(page).getByRole('checkbox', { name })

test('a house is built with subtasks, which finish its task', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '+ House' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill('Learning')
  await dialog.getByRole('button', { name: '+ Add subtask' }).click()
  await expect(dialog.getByLabel('Subtask 1', { exact: true })).toBeFocused()
  await page.keyboard.type('Math')
  await dialog.getByRole('button', { name: '+ Add subtask' }).click()
  await page.keyboard.type('Programming')
  await dialog.getByRole('button', { name: 'Build' }).click()

  await box(page, 'Math').focus()
  await page.keyboard.press('Space')
  await expect(box(page, 'Math')).toBeFocused()
  await expect(box(page, 'Learning')).not.toBeChecked()
  await expect(box(page, 'Learning')).toHaveJSProperty('indeterminate', true)
  await expect(page.locator('.house')).toHaveAttribute('data-lit', '4')

  await page.reload()
  await house(page, 'Learning, 0 of 1 task done').click()
  await expect(box(page, 'Math')).toBeChecked()
  await box(page, 'Programming').check()
  await expect(box(page, 'Learning')).toBeChecked()
  await expect(house(page, 'Learning, 1 of 1 task done')).toBeVisible()
  await expect(page.locator('.house')).toHaveAttribute('data-lit', '8')

  await box(page, 'Learning').uncheck()
  await expect(box(page, 'Math')).not.toBeChecked()
  await expect(box(page, 'Programming')).not.toBeChecked()
})

test('subtasks can be added to a task, renamed and removed', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '+ House' }).click()
  await page.getByLabel('Name').fill('Learning')
  await page.keyboard.press('Enter')

  const edit = panel(page).getByRole('button', { name: 'Edit task Learning' })
  const add = panel(page).getByRole('button', { name: '+ Add subtask' })
  await edit.click()
  for (let i = 1; i <= 8; i++) {
    await add.click()
    await page.keyboard.type(`Topic ${i}`)
  }
  await expect(add).toBeHidden()
  await page.keyboard.press('Enter')
  await expect(panel(page).getByRole('checkbox')).toHaveCount(9)
  await box(page, 'Topic 2').check()

  await edit.click()
  await panel(page).getByRole('button', { name: 'Remove subtask 1' }).click()
  await expect(panel(page).getByLabel('Subtask 1', { exact: true })).toBeFocused()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Math')
  await panel(page).getByRole('button', { name: 'Save' }).click()
  await expect(panel(page).getByRole('checkbox')).toHaveCount(8)
  await expect(box(page, 'Math')).toBeChecked()
})
