import { describe, expect, it } from 'vitest'
import { layoutCity } from '../../src/layout'
import { getPixel, isOpaque, polygonPixels } from '../../src/sprites/buffer'
import { drawGround } from '../../src/sprites/ground'
import { HOUSE_H, HOUSE_STYLES, HOUSE_W, WINDOWS_PER_HOUSE, drawHouse, litWindows } from '../../src/sprites/houses'
import { sampleCity } from '../sample'

it('has 5 house styles', () => {
  expect(HOUSE_STYLES).toHaveLength(5)
})

describe.each(HOUSE_STYLES.map((style, i) => [style.name, i] as const))('%s', (_, style) => {
  const { image, outline, windows } = drawHouse(style)

  it('has exactly 8 separate windows on the building', () => {
    expect(windows).toHaveLength(WINDOWS_PER_HOUSE)
    const pixels = windows.flat().map(String)
    expect(new Set(pixels).size).toBe(pixels.length)
    for (const glass of windows) {
      expect(glass.length).toBeGreaterThanOrEqual(20)
      for (const [x, y] of glass) expect(isOpaque(image, x, y)).toBe(true)
    }
  })

  it('has a click outline inside the sprite that covers the building', () => {
    for (const [x, y] of outline) {
      expect(x >= 0 && x <= HOUSE_W && y >= 0 && y <= HOUSE_H).toBe(true)
    }
    const inside = new Set(polygonPixels(outline).map(String))
    for (let y = 0; y < HOUSE_H; y++) {
      for (let x = 0; x < HOUSE_W; x++) {
        if (isOpaque(image, x, y)) expect(inside.has(`${x},${y}`)).toBe(true)
      }
    }
  })

  it('leaves the sprite corners outside the outline', () => {
    const inside = new Set(polygonPixels(outline).map(String))
    for (const corner of [[0, 0], [HOUSE_W - 1, 0], [0, HOUSE_H - 1], [HOUSE_W - 1, HOUSE_H - 1]]) {
      expect(inside.has(String(corner))).toBe(false)
    }
  })
})

it.each([1, 2, 3, 4, 5, 6, 7, 8])('with %i tasks, each finished task lights more windows', (total) => {
  const lit = Array.from({ length: total + 1 }, (_, done) => litWindows(done, total))
  expect(lit[0]).toBe(0)
  expect(lit[total]).toBe(8)
  for (let done = 1; done <= total; done++) {
    expect(lit[done]).toBeGreaterThan(lit[done - 1])
    if (done < total) expect(lit[done]).toBeLessThan(8)
  }
})

it('lights exactly the requested number of windows and changes nothing else', () => {
  HOUSE_STYLES.forEach((_, style) => {
    const dark = drawHouse(style)
    for (let lit = 0; lit <= 8; lit++) {
      const house = drawHouse(style, lit)
      const changed = new Set<string>()
      for (let y = 0; y < HOUSE_H; y++) {
        for (let x = 0; x < HOUSE_W; x++) {
          if (getPixel(house.image, x, y) !== getPixel(dark.image, x, y)) changed.add(`${x},${y}`)
        }
      }
      expect(changed).toEqual(new Set(house.windows.slice(0, lit).flat().map(String)))
    }
  })
})

it('draws the ground without a browser', () => {
  const layout = layoutCity(sampleCity())
  const ground = drawGround(layout)
  expect(ground.width).toBe((layout.width + layout.height) * 16)
  expect(isOpaque(ground, layout.height * 16, 4)).toBe(true)
  expect(isOpaque(ground, 0, 0)).toBe(false)
})
