import type { Layout } from './layout'
import { WALK_FRAMES, type Walker, createWalkers, walkerCount, walkerFrame } from './walkers'

export type PetKind = 'cat' | 'dog'

/** Tiles per second, and seconds of walking and sitting in turn. */
const HABITS = {
  cat: { speed: [0.45, 0.6], walk: [5, 14], sit: [3, 9] },
  dog: { speed: [0.95, 1.15], walk: [8, 20], sit: [1.5, 4] },
} as const

/** Picture after the walk cycle. */
export const SITTING_FRAME = WALK_FRAMES

export interface Pet {
  kind: PetKind
  /** undefined in a city without streets. */
  walker: Walker | undefined
  sitting: boolean
}

export function petFrame(pet: Pet): number {
  return pet.sitting || !pet.walker ? SITTING_FRAME : walkerFrame(pet.walker)
}

/** Which way a side view looks: these two directions lead to the right on the screen. */
export function looksRight({ direction }: Walker): boolean {
  return direction === '+x' || direction === '-y'
}

/** One cat and one dog, who roam the streets on their own and sit down now and then. */
export function createPets(random: () => number = Math.random) {
  const between = ([min, max]: readonly [number, number]) => min + random() * (max - min)
  const all = (['cat', 'dog'] as const).map((kind) => {
    const habits = HABITS[kind]
    const group = createWalkers((layout) => Math.min(1, walkerCount(layout)), random, habits.speed)
    const pet: Pet = { kind, walker: undefined, sitting: false }
    return { habits, group, pet, left: between(habits.walk) }
  })

  return {
    pets: all.map(({ pet }) => pet) as readonly Pet[],

    setLayout(layout: Layout): void {
      for (const { group, pet } of all) {
        group.setLayout(layout)
        pet.walker = group.walkers[0]
      }
    },

    advance(seconds: number): void {
      for (const one of all) {
        const { pet, habits, group } = one
        one.left -= seconds
        if (one.left <= 0) {
          pet.sitting = !pet.sitting
          one.left = between(pet.sitting ? habits.sit : habits.walk)
        }
        if (!pet.sitting) group.advance(seconds)
      }
    },
  }
}
