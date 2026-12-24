import { expect, it } from 'vitest'
import { GOLDEN, WATER, createDucks, isAway, isDabbling, tooClose } from '../../src/ducks'
import { layoutCity } from '../../src/layout'
import { startCity } from '../../src/model'
import { randomFrom } from '../random'
import { sampleCity } from '../sample'

const layout = layoutCity(sampleCity())

it('puts one or two ducks on every pond', () => {
  const group = createDucks(randomFrom(1))
  for (const next of [layout, layoutCity(startCity())]) {
    group.setLayout(next)
    for (const pond of next.ponds) {
      const count = group.ducks.filter((duck) => duck.pond === pond && duck.variant !== GOLDEN).length
      expect(count).toBeGreaterThanOrEqual(1)
      expect(count).toBeLessThanOrEqual(2)
    }
  }
})

it.each([1, 2, 3])('ducks swim and look for food, but stay on the water and apart (seed %i)', (seed) => {
  const group = createDucks(randomFrom(seed))
  group.setLayout(layout)
  expect(group.ducks.length).toBeGreaterThan(0)
  const swum = group.ducks.map(() => 0)
  let dabbled = false
  for (let i = 0; i < 20_000; i++) {
    const before = group.ducks.map((duck) => duck.at)
    group.advance(0.05)
    group.ducks.forEach((duck, d) => {
      if (isAway(duck)) return
      swum[d] += Math.hypot(duck.at.x - before[d].x, duck.at.y - before[d].y)
      for (const offset of [duck.at.x - duck.pond.x, duck.at.y - duck.pond.y]) {
        expect(offset).toBeGreaterThan(WATER[0] - 1e-9)
        expect(offset).toBeLessThan(WATER[1] + 1e-9)
      }
      const others = group.ducks.filter((other) => other !== duck && !isAway(other) && other.pond === duck.pond)
      expect(others.some((other) => tooClose(duck.at, other.at))).toBe(false)
      dabbled ||= isDabbling(duck)
    })
  }
  // Nobody gets stuck.
  for (const distance of swum.slice(0, -1)) expect(distance).toBeGreaterThan(20)
  expect(dabbled).toBe(true)
})

it('keeps the ducks in place while the ponds stay the same', () => {
  const group = createDucks(randomFrom(4))
  group.setLayout(layout)
  for (let i = 0; i < 500; i++) group.advance(0.05)
  const before = structuredClone(group.ducks)
  group.setLayout(layoutCity(sampleCity()))
  expect(group.ducks).toEqual(before)
})

it.each([1, 2, 3])('the golden duck moves from pond to pond after a random time (seed %i)', (seed) => {
  const group = createDucks(randomFrom(seed))
  group.setLayout(layout)
  const golden = group.ducks.filter((duck) => duck.variant === GOLDEN)
  expect(golden).toHaveLength(1)
  const [duck] = golden
  expect(isAway(duck)).toBe(false)
  const stays: number[] = []
  const visited = new Set([duck.pond])
  let { pond } = duck
  let stay = 0
  // One hour.
  for (let i = 0; i < 72_000; i++) {
    const wasAway = isAway(duck)
    group.advance(0.05)
    if (!isAway(duck)) {
      stay += 0.05
      if (wasAway) {
        expect(duck.pond).not.toBe(pond)
        pond = duck.pond
        visited.add(pond)
      }
    } else if (!wasAway) {
      stays.push(stay)
      stay = 0
    }
  }
  expect(visited.size).toBe(layout.ponds.length)
  expect(Math.min(...stays)).toBeGreaterThan(19)
  expect(Math.max(...stays)).toBeLessThan(61)
  expect(Math.max(...stays) - Math.min(...stays)).toBeGreaterThan(15)
})

it('the golden duck returns to the only pond, and stays away without one', () => {
  const group = createDucks(randomFrom(6))
  group.setLayout({ ...layout, ponds: layout.ponds.slice(0, 1) })
  const duck = group.ducks[group.ducks.length - 1]
  let returns = 0
  for (let i = 0; i < 10_000; i++) {
    const wasAway = isAway(duck)
    group.advance(0.05)
    if (wasAway && !isAway(duck)) returns += 1
  }
  expect(returns).toBeGreaterThan(3)
  group.setLayout({ ...layout, ponds: [] })
  group.advance(1)
  expect(group.ducks).toHaveLength(0)
})
