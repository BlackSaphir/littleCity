import { expect, test } from '@playwright/test'
import { sampleCity } from '../sample'
import { house, panel, seed } from './helpers'

test.beforeEach(async ({ page }) => {
  await seed(page, sampleCity())
  await page.goto('/')
})

test('shows labelled districts', async ({ page }) => {
  for (const name of ['Work', 'Free time', 'Health']) {
    await expect(page.getByRole('main').getByRole('heading', { name })).toBeVisible()
  }
})

test('click opens the right panel and the close button returns focus', async ({ page }) => {
  await house(page, 'Gym').click()
  await expect(panel(page).getByRole('heading', { name: 'Gym' })).toBeVisible()
  await expect(panel(page).getByRole('listitem')).toHaveCount(3)
  await panel(page).getByRole('button', { name: 'Close' }).click()
  await expect(panel(page)).toBeHidden()
  await expect(house(page, 'Gym')).toBeFocused()
})

test('Enter opens the right panel and Escape returns focus', async ({ page }) => {
  await house(page, 'Planning').focus()
  await page.keyboard.press('Enter')
  await expect(panel(page).getByRole('heading', { name: 'Planning' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
  await expect(house(page, 'Planning')).toBeFocused()
})

test('a focused house shows its highlight', async ({ page }) => {
  // Not with Tab: Firefox stops at the scrolling city first, and Safari skips buttons by default.
  await house(page, 'Gym').focus()
  const highlight = page.locator('.house:has(button:focus) .highlight')
  await expect(highlight).toHaveCSS('visibility', 'visible')
})

test('a transparent corner does not open its house', async ({ page }) => {
  const box = (await page.locator('[data-house-id="inbox"]').boundingBox())!
  await page.mouse.click(box.x + 3, box.y + 3)
  await expect(panel(page)).toBeHidden()
})

test('a house behind can be clicked through a transparent corner', async ({ page }) => {
  // Find a point inside the sprite box of a nearer house where another house is hit.
  const target = await page.evaluate(() => {
    const houses = [...document.querySelectorAll<HTMLElement>('.house')]
    for (const front of houses) {
      const box = front.getBoundingClientRect()
      for (let y = box.top + 1; y < box.bottom; y += 2) {
        for (let x = box.left + 1; x < box.right; x += 2) {
          const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('.house')
          if (hit && hit !== front && Number(hit.style.zIndex) < Number(front.style.zIndex)) {
            return { x, y, name: hit.querySelector('button')!.getAttribute('aria-label')!.replace(/, \d of .*/, '') }
          }
        }
      }
    }
    return null
  })
  expect(target).not.toBeNull()
  await page.mouse.click(target!.x, target!.y)
  await expect(panel(page).getByRole('heading', { name: target!.name })).toBeVisible()
})

test('images have whole-number scales at every zoom step', async ({ page }) => {
  for (const zoom of [1, 2, 3]) {
    await page.getByRole('button', { name: `Zoom ${zoom}x` }).click()
    const scales = await page.locator('.world img').evaluateAll((images) =>
      (images as HTMLImageElement[]).flatMap((image) => {
        const box = image.getBoundingClientRect()
        return [box.width / image.naturalWidth, box.height / image.naturalHeight]
      }),
    )
    expect(scales.length).toBeGreaterThan(2)
    expect(new Set(scales)).toEqual(new Set([zoom]))
  }
})

test('district labels do not overlap and keep their size', async ({ page }) => {
  const heights = new Set<number>()
  for (const zoom of [1, 2, 3]) {
    await page.getByRole('button', { name: `Zoom ${zoom}x` }).click()
    const boxes = await page
      .locator('.district-label')
      .evaluateAll((labels) => labels.map((label) => label.getBoundingClientRect().toJSON() as DOMRect))
    boxes.forEach((a, i) => {
      heights.add(a.height)
      for (const b of boxes.slice(i + 1)) {
        expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true)
      }
    })
  }
  expect(heights.size).toBe(1)
})

test('each district label is next to one of its houses', async ({ page }) => {
  for (const zoom of [1, 2, 3]) {
    await page.getByRole('button', { name: `Zoom ${zoom}x` }).click()
    for (const [theme, id] of [['Work', 'inbox'], ['Health', 'gym'], ['Free time', 'friends']]) {
      const label = (await page.locator('.district-label', { hasText: theme }).boundingBox())!
      const box = (await page.locator(`[data-house-id="${id}"]`).boundingBox())!
      const gapX = Math.max(box.x - (label.x + label.width), label.x - (box.x + box.width))
      const gapY = Math.max(box.y - (label.y + label.height), label.y - (box.y + box.height))
      expect(Math.max(gapX, gapY)).toBeLessThanOrEqual(4 * zoom)
    }
  }
})

test('the default zoom is 2x on every screen', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Zoom 2x' })).toHaveAttribute('aria-pressed', 'true')
  await page.setViewportSize({ width: 390, height: 800 })
  await page.reload()
  await expect(page.getByRole('button', { name: 'Zoom 2x' })).toHaveAttribute('aria-pressed', 'true')
})
