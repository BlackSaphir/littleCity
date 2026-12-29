import { describe, expect, it } from 'vitest'
import { PLOT_TILES, depthOf, districtAt, isStreet, layoutCity, plotCentre, toScreen } from '../../src/layout'
import type { City, House } from '../../src/model'
import { isOpaque } from '../../src/sprites/buffer'
import { HOUSE_ANCHOR, HOUSE_H, HOUSE_STYLES, HOUSE_W, drawHouse } from '../../src/sprites/houses'

function cityOf(themeCount: number, houseThemes: (string | null)[]): City {
  return {
    version: 1,
    themes: Array.from({ length: themeCount }, (_, i) => ({ id: `t${i}`, name: `Theme ${i}`, color: '#fff' })),
    houses: houseThemes.map((themeId, i): House => ({ id: `h${i}`, name: `House ${i}`, style: 0, themeId, tasks: [] })),
  }
}

const ten = Array.from({ length: 10 }, (_, i) => i)
const cities: [string, City][] = [
  ['no themes and no houses', cityOf(0, [])],
  ['6 empty themes', cityOf(6, [])],
  ['10 houses in 6 themes plus Unassigned', cityOf(6, ten.map((i) => (i % 7 === 6 ? null : `t${i % 7}`)))],
  ['10 houses in one of 6 themes', cityOf(6, ten.map(() => 't3'))],
  ['10 houses in the only theme', cityOf(1, ten.map(() => 't0'))],
  ['10 unassigned houses', cityOf(0, ten.map(() => null))],
]

describe.each(cities)('layout with %s', (_, city) => {
  const layout = layoutCity(city)
  const plots = layout.districts.flatMap((d) => d.plots)

  it('gives every house exactly one plot in its own district', () => {
    expect(plots.map((p) => p.houseId).filter(Boolean).sort()).toEqual(city.houses.map((h) => h.id).sort())
    for (const house of city.houses) {
      const district = layout.districts.find((d) => d.themeId === house.themeId)!
      expect(district.plots.some((p) => p.houseId === house.id)).toBe(true)
    }
  })

  it('keeps plots apart, off the streets and inside their district', () => {
    const used = new Set<string>()
    for (const district of layout.districts) {
      expect(district.plots.length).toBeGreaterThan(0)
      for (const plot of district.plots) {
        for (let y = plot.y; y < plot.y + PLOT_TILES; y++) {
          for (let x = plot.x; x < plot.x + PLOT_TILES; x++) {
            expect(used.has(`${x},${y}`)).toBe(false)
            used.add(`${x},${y}`)
            expect(isStreet(layout, x, y)).toBe(false)
            expect(districtAt(layout, x, y)).toBe(district)
            expect(x < layout.width && y < layout.height).toBe(true)
          }
        }
      }
    }
  })

  it.each(['town', 'neon'] as const)('leaves most of every house free to click, whatever stands in front of it (%s)', (world) => {
    const houses = plots.filter((p) => p.houseId !== null).map((p) => {
      const centre = plotCentre(p)
      const at = toScreen(centre.x, centre.y)
      return { x: at.x - HOUSE_ANCHOR.x, y: at.y - HOUSE_ANCHOR.y, depth: depthOf(centre.x, centre.y) }
    })
    const images = HOUSE_STYLES[world].map((_, style) => drawHouse(style, 0, world).image)
    for (const front of images) {
      for (const back of images) {
        for (const house of houses) {
          const nearer = houses.filter((h) => h.depth > house.depth)
          let [all, free] = [0, 0]
          for (let y = 0; y < HOUSE_H; y++) {
            for (let x = 0; x < HOUSE_W; x++) {
              if (!isOpaque(back, x, y)) continue
              all++
              if (!nearer.some((h) => isOpaque(front, house.x + x - h.x, house.y + y - h.y))) free++
            }
          }
          expect(free / all).toBeGreaterThan(0.7)
        }
      }
    }
  })

  it('keeps trees and ponds off streets, plots and each other', () => {
    const tiles = [
      ...layout.trees,
      ...layout.ponds.flatMap((p) => [0, 1].flatMap((dx) => [0, 1].map((dy) => ({ x: p.x + dx, y: p.y + dy })))),
    ]
    expect(new Set(tiles.map((t) => `${t.x},${t.y}`)).size).toBe(tiles.length)
    for (const { x, y } of tiles) {
      expect(isStreet(layout, x, y)).toBe(false)
      expect(plots.some((p) => x >= p.x && x < p.x + PLOT_TILES && y >= p.y && y < p.y + PLOT_TILES)).toBe(false)
      expect(x >= 0 && y >= 0 && x < layout.width && y < layout.height).toBe(true)
    }
  })

  it('has a street in front of every row of houses', () => {
    for (const plot of plots) expect([2, 3].some((d) => isStreet(layout, plot.x, plot.y + d))).toBe(true)
  })

  it('connects all streets', () => {
    const streets = new Set<string>()
    for (let y = 0; y < layout.height; y++) {
      for (let x = 0; x < layout.width; x++) if (isStreet(layout, x, y)) streets.add(`${x},${y}`)
    }
    const queue = [...streets].slice(0, 1)
    const reached = new Set(queue)
    for (const key of queue) {
      const [x, y] = key.split(',').map(Number)
      for (const next of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) {
        if (!streets.has(next) || reached.has(next)) continue
        reached.add(next)
        queue.push(next)
      }
    }
    expect(reached.size).toBe(streets.size)
  })
})

it('shows Unassigned only when it has houses', () => {
  expect(layoutCity(cityOf(2, ['t0'])).districts.map((d) => d.themeId)).toEqual(['t0', 't1'])
  expect(layoutCity(cityOf(2, ['t0', null])).districts.map((d) => d.themeId)).toContain(null)
})

it('orders houses by how near they are', () => {
  const [behind, front] = layoutCity(cityOf(1, ['t0', 't0'])).districts[0].plots.map(plotCentre)
  expect(depthOf(front.x, front.y)).toBeGreaterThan(depthOf(behind.x, behind.y))
  expect(toScreen(front.x, front.y).y).toBeGreaterThan(toScreen(behind.x, behind.y).y)
})
