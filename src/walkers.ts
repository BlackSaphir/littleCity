import { type Layout, type Point, TILE_W, isStreet } from './layout'

/** Street tiles for each human. More would look crowded long before it became slow. */
const TILES_PER_WALKER = 6
const MIN_WALKERS = 2
export const MAX_WALKERS = 16
export const WALK_FRAMES = 4

/** Art pixels a human moves sideways while crossing one tile. */
const PIXELS_PER_TILE = TILE_W / 2
/** Art pixels per step of the walk cycle. */
const PIXELS_PER_FRAME = 3

/** Directions along the street grid: x runs down-right on screen, y down-left. */
export type Direction = '+x' | '-x' | '+y' | '-y'

const MOVES: Record<Direction, Point> = {
  '+x': { x: 1, y: 0 },
  '-x': { x: -1, y: 0 },
  '+y': { x: 0, y: 1 },
  '-y': { x: 0, y: -1 },
}
const DIRECTIONS = Object.keys(MOVES) as Direction[]

export interface Walker {
  /** Street tile the walker is leaving, in the given direction. */
  tile: Point
  direction: Direction
  /** Part of the way to the next tile, from 0 to 1. */
  progress: number
  /** Tiles per second. */
  speed: number
  /** Whole tiles walked so far; keeps the walk cycle smooth from tile to tile. */
  walked: number
}

/** Ground position in tiles, on the street's centre line and in steps of whole art pixels. */
export function walkerPosition(walker: Walker): Point {
  const move = MOVES[walker.direction]
  const progress = Math.floor(walker.progress * PIXELS_PER_TILE) / PIXELS_PER_TILE
  return { x: walker.tile.x + 0.5 + move.x * progress, y: walker.tile.y + 0.5 + move.y * progress }
}

export function walkerFrame(walker: Walker): number {
  const pixels = Math.floor((walker.walked + walker.progress) * PIXELS_PER_TILE)
  return Math.floor(pixels / PIXELS_PER_FRAME) % WALK_FRAMES
}

function exits(layout: Layout, tile: Point): Direction[] {
  return DIRECTIONS.filter((d) => isStreet(layout, tile.x + MOVES[d].x, tile.y + MOVES[d].y))
}

const isOpposite = (a: Direction, b: Direction) => a[1] === b[1] && a[0] !== b[0]

function streetTiles(layout: Layout): Point[] {
  const tiles: Point[] = []
  for (let y = 0; y < layout.height; y++) {
    for (let x = 0; x < layout.width; x++) if (isStreet(layout, x, y)) tiles.push({ x, y })
  }
  return tiles
}

/** A larger town has more humans; one without streets has none. */
export function walkerCount(layout: Layout): number {
  const tiles = streetTiles(layout).length
  if (tiles === 0) return 0
  return Math.min(MAX_WALKERS, Math.max(MIN_WALKERS, Math.round(tiles / TILES_PER_WALKER)))
}

/** Humans who choose random routes along the streets. */
export function createWalkers(
  countFor: (layout: Layout) => number = walkerCount,
  random: () => number = Math.random,
  [slowest, fastest]: readonly [number, number] = [0.65, 1],
) {
  const walkers: Walker[] = []
  let layout: Layout | null = null

  const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)]

  return {
    walkers: walkers as readonly Walker[],

    /** Keeps everyone who is still on a street and puts the others on the nearest one. Then fits their number. */
    setLayout(next: Layout): void {
      layout = next
      const tiles = streetTiles(next)
      if (tiles.length === 0) {
        walkers.length = 0
        return
      }
      const count = countFor(next)
      walkers.length = Math.min(walkers.length, count)
      for (const walker of walkers) {
        const { tile, direction } = walker
        const target = { x: tile.x + MOVES[direction].x, y: tile.y + MOVES[direction].y }
        if (isStreet(next, tile.x, tile.y) && isStreet(next, target.x, target.y)) continue
        const distance = (t: Point) => Math.abs(t.x - tile.x) + Math.abs(t.y - tile.y)
        walker.tile = tiles.reduce((best, t) => (distance(t) < distance(best) ? t : best))
        walker.direction = pick(exits(next, walker.tile))
        walker.progress = 0
      }
      while (walkers.length < count) {
        const tile = pick(tiles)
        walkers.push({ tile, direction: pick(exits(next, tile)), progress: 0, speed: slowest + random() * (fastest - slowest), walked: 0 })
      }
    },

    advance(seconds: number): void {
      if (!layout) return
      for (const walker of walkers) {
        walker.progress += seconds * walker.speed
        while (walker.progress >= 1) {
          const move = MOVES[walker.direction]
          walker.tile = { x: walker.tile.x + move.x, y: walker.tile.y + move.y }
          walker.progress -= 1
          walker.walked += 1
          // Nobody turns round in the middle of a street, unless it ends there.
          const all = exits(layout, walker.tile)
          const onward = all.filter((d) => !isOpposite(d, walker.direction))
          walker.direction = pick(onward.length > 0 ? onward : all)
        }
      }
    },
  }
}
