import { describe, expect, it } from 'vitest'
import { layoutCity, toScreen } from '../../src/layout'
import { getPixel, isOpaque, polygonPixels } from '../../src/sprites/buffer'
import { drawGround } from '../../src/sprites/ground'
import { HOUSE_H, HOUSE_STYLES, HOUSE_W, WINDOWS_PER_HOUSE, drawHouse, litWindows } from '../../src/sprites/houses'
import { TREE_H, TREE_VARIANTS, TREE_W, drawTree } from '../../src/sprites/trees'
import { sampleCity } from '../sample'

const worlds = ['town', 'neon'] as const

it.each(worlds)('has 5 house styles (%s)', (world) => {
  expect(HOUSE_STYLES[world]).toHaveLength(5)
})

const styles = worlds.flatMap((world) => HOUSE_STYLES[world].map((style, i) => [style.name, i, world] as const))
describe.each(styles)('%s', (_, style, world) => {
  const { image, outline, windows } = drawHouse(style, 0, world)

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

it('lights windows for started tasks, but all of them only when everything is done', () => {
  expect(litWindows(0, 1, 1 / 3)).toBe(2)
  expect(litWindows(0, 2, 1 / 3 + 2 / 3)).toBe(4)
  for (let total = 1; total <= 8; total++) {
    const almost = litWindows(total - 1, total, total - 1 / 8)
    expect(almost).toBeLessThan(8)
    expect(almost).toBeGreaterThanOrEqual(litWindows(total - 1, total))
  }
})

it.each(worlds)('lights exactly the requested number of windows and changes nothing else (%s)', (world) => {
  HOUSE_STYLES[world].forEach((_, style) => {
    const dark = drawHouse(style, 0, world)
    for (let lit = 0; lit <= 8; lit++) {
      const house = drawHouse(style, lit, world)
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

it.each(worlds)('draws the ground without a browser (%s)', (world) => {
  const layout = layoutCity(sampleCity())
  const ground = drawGround(layout, world)
  expect(ground.width).toBe((layout.width + layout.height) * 16)
  expect(isOpaque(ground, layout.height * 16, 4)).toBe(true)
  expect(isOpaque(ground, 0, 0)).toBe(false)
})

it.each(worlds)('draws trees or street furniture with a foot on the ground (%s)', (world) => {
  for (let variant = 0; variant < TREE_VARIANTS[world]; variant++) {
    const tree = drawTree(variant, world)
    expect([tree.width, tree.height]).toEqual([TREE_W, TREE_H])
    expect([7, 8].some((x) => isOpaque(tree, x, TREE_H - 3))).toBe(true)
  }
})

describe.each(worlds)('streets (%s)', (world) => {
  /** The most common colour in a part of a tile, because the asphalt is slightly speckled. */
  const colorOf = (themeColors: [string, string], x0: number, y0: number, x1: number, y1: number) => {
    const city = sampleCity()
    city.themes[0].color = themeColors[0]
    city.themes[2].color = themeColors[1]
    const layout = layoutCity(city)
    const ground = drawGround(layout, world)
    const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => {
      const at = toScreen(x, y)
      return [layout.height * 16 + at.x, at.y] as const
    })
    const counts = new Map<number, number>()
    for (const [x, y] of polygonPixels(corners)) {
      const color = getPixel(ground, x, y)
      counts.set(color, (counts.get(color) ?? 0) + 1)
    }
    return [...counts].sort((a, b) => b[1] - a[1])[0][0]
  }
  // Work lies behind Health; the street between them runs along y = 3.
  const asphalt = [1, 3.28, 2, 3.42] as const
  const pavementOfWork = [1, 3, 2, 3.18] as const
  const pavementOfHealth = [1, 3.82, 2, 4] as const

  it('have the same asphalt in every district', () => {
    expect(colorOf(['#ff0000', '#0000ff'], ...asphalt)).toBe(colorOf(['#00ff00', '#ffff00'], ...asphalt))
  })

  it('have pavements in the colour of the district beside them', () => {
    const work = (a: string, b: string) => colorOf([a, b], ...pavementOfWork)
    const health = (a: string, b: string) => colorOf([a, b], ...pavementOfHealth)
    expect(work('#ff0000', '#0000ff')).toBe(work('#ff0000', '#00ff00'))
    expect(work('#ff0000', '#0000ff')).not.toBe(work('#00ff00', '#0000ff'))
    expect(health('#ff0000', '#0000ff')).toBe(health('#00ff00', '#0000ff'))
    expect(health('#ff0000', '#0000ff')).not.toBe(health('#ff0000', '#00ff00'))
  })
})
