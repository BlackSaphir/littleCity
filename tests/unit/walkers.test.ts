import { describe, expect, it } from 'vitest'
import { type Layout, depthOf, isStreet, layoutCity, plotCentre, toScreen } from '../../src/layout'
import { deleteTheme, editHouse, startCity } from '../../src/model'
import { getPixel, isOpaque } from '../../src/sprites/buffer'
import { HUMAN_H, HUMAN_LOOKS, HUMAN_W, drawHumanSheet } from '../../src/sprites/humans'
import { MAX_WALKERS, WALK_FRAMES, createWalkers, walkerCount, walkerFrame, walkerPosition } from '../../src/walkers'
import { randomFrom } from '../random'
import { sampleCity } from '../sample'

const full = layoutCity(sampleCity())
let moved = sampleCity()
for (const house of moved.houses) moved = editHouse(moved, house.id, { themeId: 'free' })
const empty = startCity()
const layouts = [full, layoutCity(moved), layoutCity(empty), layoutCity(deleteTheme(deleteTheme(empty, 'work'), 'free')), full]

describe('walking', () => {
  it.each([1, 2, 3])('stays on the streets for a long time and after layout changes (seed %i)', (seed) => {
    const group = createWalkers(walkerCount, randomFrom(seed))
    const onStreet = (layout: Layout) => {
      for (const walker of group.walkers) {
        const { x, y } = walkerPosition(walker)
        expect(isStreet(layout, Math.floor(x), Math.floor(y))).toBe(true)
        // On a centre line, and on whole art pixels sideways.
        expect(x % 1 === 0.5 || y % 1 === 0.5).toBe(true)
        expect(Number.isInteger(toScreen(x, y).x)).toBe(true)
        expect(walkerFrame(walker)).toBeLessThan(WALK_FRAMES)
      }
    }
    for (const layout of layouts) {
      group.setLayout(layout)
      expect(group.walkers).toHaveLength(walkerCount(layout))
      onStreet(layout)
      for (let i = 0; i < 5000; i++) {
        group.advance(0.05)
        onStreet(layout)
      }
    }
  })

  it('never jumps by more than one tile width per picture', () => {
    const group = createWalkers(() => 1, randomFrom(7))
    group.setLayout(full)
    let before = walkerPosition(group.walkers[0])
    for (let i = 0; i < 5000; i++) {
      group.advance(1 / 60)
      const after = walkerPosition(group.walkers[0])
      expect(Math.abs(after.x - before.x) + Math.abs(after.y - before.y)).toBeLessThanOrEqual(2 / 16)
      before = after
    }
  })

  it('visits a good part of the city', () => {
    const group = createWalkers(() => 1, randomFrom(3))
    group.setLayout(full)
    const visited = new Set<string>()
    for (let i = 0; i < 20000; i++) {
      group.advance(0.1)
      visited.add(JSON.stringify(group.walkers[0].tile))
    }
    expect(visited.size).toBeGreaterThan(40)
  })

  it('leaves a city without streets empty and returns when there are streets again', () => {
    const group = createWalkers(() => 4, randomFrom(1))
    group.setLayout(layoutCity({ version: 1, houses: [], themes: [] }))
    group.advance(1)
    expect(group.walkers).toHaveLength(0)
    group.setLayout(full)
    expect(group.walkers).toHaveLength(4)
  })
})

it('has more humans in a larger town, up to a limit', () => {
  const small = walkerCount(layoutCity(empty))
  expect(small).toBeGreaterThanOrEqual(2)
  expect(walkerCount(full)).toBeGreaterThan(small)
  const streets = Array.from({ length: 50 }, () => '#'.repeat(50))
  expect(walkerCount({ ...full, width: 50, height: 50, streets })).toBe(MAX_WALKERS)
})

it('gives humans on each side of a house the correct depth', () => {
  for (const plot of full.districts.flatMap((d) => d.plots)) {
    const centre = plotCentre(plot)
    const house = depthOf(centre.x, centre.y)
    for (let along = 0; along <= 2; along += 1 / 16) {
      // Streets behind the house, then the ones in front of it.
      expect(depthOf(plot.x + along, plot.y - 0.5)).toBeLessThan(house)
      expect(depthOf(plot.x - 0.5, plot.y + along)).toBeLessThan(house)
      expect(depthOf(plot.x + along, plot.y + 2.5)).toBeGreaterThan(house)
      expect(depthOf(plot.x + 2.5, plot.y + along)).toBeGreaterThan(house)
    }
  }
})

it.each(['town', 'neon'] as const)('draws 6 different humans with a walk cycle for each direction (%s)', (world) => {
  expect(HUMAN_LOOKS[world]).toHaveLength(6)
  const pictures = new Set<string>()
  HUMAN_LOOKS[world].forEach((_, variant) => {
    const sheet = drawHumanSheet(variant, world)
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < WALK_FRAMES; column++) {
        let picture = ''
        for (let y = 0; y < HUMAN_H; y++) {
          for (let x = 0; x < HUMAN_W; x++) {
            const [px, py] = [column * HUMAN_W + x, row * HUMAN_H + y]
            picture += isOpaque(sheet, px, py) ? getPixel(sheet, px, py).toString(16) : '.'
          }
        }
        pictures.add(picture)
      }
    }
  })
  expect(pictures.size).toBe(6 * 4 * WALK_FRAMES)
})
