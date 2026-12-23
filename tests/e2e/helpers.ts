import type { Page } from '@playwright/test'
import type { City } from '../../src/model'

export const STORAGE_KEY = 'littlecity.v1'

export const house = (page: Page, name: string) => page.getByRole('main').getByRole('button', { name })
export const panel = (page: Page) => page.getByRole('complementary')

/** Saves a city before the page first loads; later reloads keep what the page saved. */
export async function seed(page: Page, city: City | string): Promise<void> {
  const raw = typeof city === 'string' ? city : JSON.stringify(city)
  await page.context().addInitScript(
    ([key, value]) => {
      if (localStorage.getItem('seeded')) return
      localStorage.setItem('seeded', '1')
      localStorage.setItem(key, value)
    },
    [STORAGE_KEY, raw],
  )
}
