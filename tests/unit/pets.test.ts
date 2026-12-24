import { expect, it } from 'vitest'
import { isStreet, layoutCity } from '../../src/layout'
import { SITTING_FRAME, createPets, petFrame } from '../../src/pets'
import { drawPetSheet, petSize } from '../../src/sprites/pets'
import { walkerPosition } from '../../src/walkers'
import { randomFrom } from '../random'
import { sampleCity } from '../sample'

const layout = layoutCity(sampleCity())

it.each([1, 2, 3])('a cat and a dog roam the streets, and sit still now and then (seed %i)', (seed) => {
  const group = createPets(randomFrom(seed))
  group.setLayout(layout)
  expect(group.pets.map((pet) => pet.kind)).toEqual(['cat', 'dog'])
  const visited = group.pets.map(() => new Set<string>())
  const sat = [0, 0]
  for (let i = 0; i < 20_000; i++) {
    const before = group.pets.map((pet) => walkerPosition(pet.walker!))
    group.advance(0.05)
    group.pets.forEach((pet, p) => {
      const at = walkerPosition(pet.walker!)
      expect(isStreet(layout, Math.floor(at.x), Math.floor(at.y))).toBe(true)
      visited[p].add(`${Math.floor(at.x)}/${Math.floor(at.y)}`)
      if (pet.sitting) {
        sat[p] += 1
        expect(at).toEqual(before[p])
        expect(petFrame(pet)).toBe(SITTING_FRAME)
      } else expect(petFrame(pet)).toBeLessThan(SITTING_FRAME)
    })
  }
  for (const tiles of visited) expect(tiles.size).toBeGreaterThan(20)
  for (const count of sat) expect(count).toBeGreaterThan(0)
})

it('there are no pets without streets, and they come back with the streets', () => {
  const group = createPets(randomFrom(1))
  group.setLayout(layoutCity({ version: 1, houses: [], themes: [] }))
  group.advance(1)
  for (const pet of group.pets) expect(pet.walker).toBeUndefined()
  group.setLayout(layout)
  for (const pet of group.pets) expect(pet.walker).toBeDefined()
})

it.each(['cat', 'dog'] as const)('draws the %s in 5 pictures of the same size for each side', (kind) => {
  const { width, height } = petSize(kind)
  const sheet = drawPetSheet(kind)
  expect([sheet.width, sheet.height]).toEqual([width * (SITTING_FRAME + 1), height * 2])
})
