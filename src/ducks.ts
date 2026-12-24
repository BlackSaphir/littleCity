import { type Layout, type Point, noise, toScreen } from './layout'

/** Tiles per second. */
const SPEED = 0.25
/** Part of a pond, in tiles from its back corner, in which a duck does not touch the shore. */
export const WATER = [0.72, 1.28] as const
/** Seconds between two trips. */
const REST = [1, 5] as const
/** Seconds with the head under water. */
const DABBLE_TIME = 1.4
/** Art pixels between two ducks, sideways and down. They need only one of the two. */
const APART = { x: 9, y: 4 }

/** Seconds the golden duck stays on a pond, and seconds until it appears on the next one. */
const STAY = [20, 60] as const
const AWAY = [1, 4] as const
export const GOLDEN = 2

/** The golden duck is only visiting. */
export interface Visit {
  /** Seconds since it appeared, and until it leaves. */
  age: number
  left: number
  /** Seconds until it appears again; 0 while it is there. */
  away: number
}

export interface Duck {
  /** Back tile of the duck's pond. */
  pond: Point
  /** Ground position in tiles. */
  at: Point
  /** null while the duck rests. */
  target: Point | null
  /** Seconds until the next trip. */
  rest: number
  /** Looks for food at the end of this rest. */
  hungry: boolean
  /** 1 looks to the right, -1 to the left. */
  heading: 1 | -1
  /** 0 is a drake, 1 a hen, 2 the golden duck. */
  variant: number
  /** Only for the golden duck. */
  visit?: Visit
}

export const isDabbling = (duck: Duck) => !duck.target && duck.hungry && duck.rest < DABBLE_TIME

export const isAway = (duck: Duck) => duck.visit !== undefined && duck.visit.away > 0

export function tooClose(a: Point, b: Point): boolean {
  const p = toScreen(a.x - b.x, a.y - b.y)
  return Math.abs(p.x) < APART.x && Math.abs(p.y) < APART.y
}

/** One or two ducks on every pond, who swim a little, rest and look for food, and a golden one who changes ponds. */
export function createDucks(random: () => number = Math.random) {
  let ducks: Duck[] = []
  let ponds: readonly Point[] = []
  let key = ''

  const between = ([min, max]: readonly [number, number]) => min + random() * (max - min)

  const isBlocked = (duck: Duck, at: Point, pond = duck.pond) =>
    ducks.some((other) => other !== duck && !isAway(other) && other.pond === pond && tooClose(at, other.at))

  /** The furthest of a few random places that the duck can reach without passing through another one. */
  function findTarget(duck: Duck): Point | null {
    const { pond, at } = duck
    let best: Point | null = null
    let longest = 0
    for (let attempt = 0; attempt < 8; attempt++) {
      const to = { x: pond.x + between(WATER), y: pond.y + between(WATER) }
      const way = [0.25, 0.5, 0.75, 1].map((part) => ({ x: at.x + (to.x - at.x) * part, y: at.y + (to.y - at.y) * part }))
      const length = Math.hypot(to.x - at.x, to.y - at.y)
      if (length <= longest || way.some((point) => isBlocked(duck, point))) continue
      best = to
      longest = length
    }
    return best
  }

  function settle(duck: Duck): void {
    duck.target = null
    duck.rest = between(REST)
    duck.hungry = random() < 0.5
  }

  /** Puts the golden duck on a pond, another one if there is a choice. */
  function appear(duck: Duck, visit: Visit): void {
    const others = ponds.filter((pond) => pond !== duck.pond)
    const choice = others.length > 0 ? others : ponds
    for (let attempt = 0; attempt < 60; attempt++) {
      const pond = choice[Math.floor(random() * choice.length)]
      // Between two ducks there is often only room in a corner, which a random place rarely meets.
      const place = () => (attempt % 2 === 0 ? between(WATER) : WATER[random() < 0.5 ? 0 : 1])
      const at = { x: pond.x + place(), y: pond.y + place() }
      if (isBlocked(duck, at, pond)) continue
      duck.pond = pond
      duck.at = at
      Object.assign(visit, { age: 0, left: between(STAY), away: 0 })
      settle(duck)
      return
    }
    // No room between the other ducks right now, so it stays away a little longer.
    visit.away = 1
  }

  return {
    get ducks(): readonly Duck[] {
      return ducks
    },

    /** The ducks stay where they are if the ponds do. */
    setLayout(layout: Layout): void {
      const next = JSON.stringify(layout.ponds)
      if (next === key) return
      key = next
      ponds = layout.ponds
      ducks = layout.ponds.flatMap((pond) => {
        const count = noise(pond.x, pond.y) < 0.35 ? 1 : 2
        return Array.from({ length: count }, (_, i): Duck => {
          // Opposite corners of the water, left and right on the screen.
          const [x, y] = i === 0 ? WATER : [WATER[1], WATER[0]]
          const duck: Duck = {
            pond,
            at: { x: pond.x + x, y: pond.y + y },
            target: null,
            rest: 0,
            hungry: false,
            heading: i === 0 ? 1 : -1,
            variant: i,
          }
          settle(duck)
          return duck
        })
      })
      if (ponds.length === 0) return
      const visit: Visit = { age: 0, left: 0, away: 1 }
      const pond = ponds[Math.floor(random() * ponds.length)]
      const golden: Duck = { pond, at: pond, target: null, rest: 0, hungry: false, heading: 1, variant: GOLDEN, visit }
      ducks.push(golden)
      appear(golden, visit)
    },

    advance(seconds: number): void {
      for (const duck of ducks) {
        const { visit } = duck
        if (visit) {
          if (visit.away > 0) {
            visit.away -= seconds
            if (visit.away <= 0) appear(duck, visit)
            continue
          }
          visit.age += seconds
          visit.left -= seconds
          if (visit.left <= 0) {
            visit.away = between(AWAY)
            continue
          }
        }
        const { at, target } = duck
        if (!target) {
          duck.rest -= seconds
          if (duck.rest > 0) continue
          const next = findTarget(duck)
          if (!next) {
            settle(duck)
            continue
          }
          duck.target = next
          duck.heading = toScreen(next.x - at.x, next.y - at.y).x < 0 ? -1 : 1
          continue
        }
        const way = { x: target.x - at.x, y: target.y - at.y }
        const distance = Math.hypot(way.x, way.y)
        const step = Math.min(distance, SPEED * seconds)
        const next = distance === 0 ? at : { x: at.x + (way.x / distance) * step, y: at.y + (way.y / distance) * step }
        // Ducks stop before they swim into each other.
        const blocked = isBlocked(duck, next)
        if (!blocked) duck.at = next
        if (blocked || step === distance) settle(duck)
      }
    },
  }
}
