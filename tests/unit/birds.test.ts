import { expect, it } from 'vitest'
import { MAX_FLOCK, SKY_MARGIN, birdFrame, createBirds } from '../../src/birds'
import { getPixel, isOpaque } from '../../src/sprites/buffer'
import { BIRD_H, BIRD_VARIANTS, BIRD_W, drawBirdSheet } from '../../src/sprites/birds'
import { randomFrom } from '../random'

const SKY = { x: 600, y: 400 }

it.each([1, 2, 3])('flocks cross the whole sky, one after the other (seed %i)', (seed) => {
  const birds = createBirds(BIRD_VARIANTS, randomFrom(seed))
  const headings = new Set<number>()
  let flights = 0
  let before = birds.flock
  let lastX: number[] = []
  // One hour.
  for (let i = 0; i < 72_000; i++) {
    birds.advance(0.05, () => SKY)
    const { flock } = birds
    if (flock && !before) {
      flights += 1
      headings.add(flock.heading)
      expect(flock.birds.length).toBeGreaterThanOrEqual(1)
      expect(flock.birds.length).toBeLessThanOrEqual(MAX_FLOCK)
      expect(flock.variant).toBeLessThan(BIRD_VARIANTS)
      // Nobody appears inside the sky.
      for (const { x } of flock.birds) expect(flock.heading === 1 ? x <= -SKY_MARGIN : x >= SKY.x + SKY_MARGIN).toBe(true)
    }
    if (!flock && before) {
      // Nobody disappears inside it either.
      for (const x of lastX) expect(before.heading === 1 ? x > SKY.x : x < 0).toBe(true)
    }
    for (const bird of flock?.birds ?? []) expect([0, 1, 2]).toContain(birdFrame(flock!, bird))
    lastX = flock?.birds.map((b) => b.x) ?? []
    before = flock
  }
  expect(flights).toBeGreaterThan(60)
  expect(flights).toBeLessThan(200)
  expect(headings.size).toBe(2)
})

it('leaves the sky empty for a while after a flight was ended', () => {
  const birds = createBirds(1, randomFrom(5))
  while (!birds.flock) birds.advance(0.1, () => SKY)
  birds.clear()
  for (let i = 0; i < 90; i++) birds.advance(0.1, () => SKY)
  expect(birds.flock).toBeNull()
})

it.each(['town', 'neon'] as const)('draws 3 wing positions in both directions for each kind of bird (%s)', (world) => {
  const pictures = new Set<string>()
  for (let variant = 0; variant < BIRD_VARIANTS; variant++) {
    const sheet = drawBirdSheet(variant, world)
    for (let row = 0; row < 2; row++) {
      for (let column = 0; column < 3; column++) {
        let picture = ''
        for (let y = row * BIRD_H; y < (row + 1) * BIRD_H; y++) {
          for (let x = column * BIRD_W; x < (column + 1) * BIRD_W; x++) {
            picture += isOpaque(sheet, x, y) ? getPixel(sheet, x, y).toString(16) : '.'
          }
        }
        pictures.add(picture)
      }
    }
  }
  expect(pictures.size).toBe(BIRD_VARIANTS * 2 * 3)
})
