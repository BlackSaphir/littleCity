import type { Point } from './layout'

export const MAX_FLOCK = 5
/** Pictures of the wing beat: up, level, down, level. */
export const WING_BEAT = [0, 1, 2, 1] as const

/** Seconds of empty sky: before the first flock, and between two flocks. */
const FIRST_WAIT = [2, 6] as const
const WAIT = [10, 30] as const
/** Pictures of the wing beat per second. */
const BEAT_SPEED = 8
/** Space between the edge of the sky and a bird that cannot be seen, in art pixels. */
export const SKY_MARGIN = 16

export interface Bird {
  /** Position in art pixels, from the top left corner of the sky. */
  x: number
  y: number
  /** Offset in the wing beat, so that a flock does not flap in step. */
  phase: number
}

export interface Flock {
  /** 1 flies to the right, -1 to the left. */
  heading: 1 | -1
  /** Art pixels per second. */
  speed: number
  /** Art pixels down for each one sideways. */
  slope: number
  variant: number
  /** Seconds in the air. */
  time: number
  birds: Bird[]
}

export function birdFrame(flock: Flock, bird: Bird): number {
  return WING_BEAT[Math.floor(flock.time * BEAT_SPEED + bird.phase) % WING_BEAT.length]
}

/** Now and then a small flock crosses the sky. There is never more than one. */
export function createBirds(variants: number, random: () => number = Math.random) {
  const between = ([min, max]: readonly [number, number]) => min + random() * (max - min)
  let flock: Flock | null = null
  let wait = between(FIRST_WAIT)
  /** Where a flock to the right has left the sky. */
  let end = 0

  function launch(sky: Point): Flock {
    const heading = random() < 0.5 ? 1 : -1
    const start = { x: heading === 1 ? -SKY_MARGIN : sky.x + SKY_MARGIN, y: between([0.15, 0.75]) * sky.y }
    const count = 1 + Math.floor(random() * MAX_FLOCK)
    return {
      heading,
      speed: between([32, 46]),
      slope: between([-0.2, 0.2]),
      variant: Math.floor(random() * variants),
      time: 0,
      // A loose V behind the first bird.
      birds: Array.from({ length: count }, (_, i) => {
        const row = Math.ceil(i / 2)
        const side = i % 2 === 0 ? 1 : -1
        return {
          x: start.x - heading * (row * 13 + random() * 4),
          y: start.y + side * row * 8 + random() * 3,
          phase: random() * WING_BEAT.length,
        }
      }),
    }
  }

  return {
    get flock(): Flock | null {
      return flock
    },

    /** `skySize` is only asked for when a flock starts. */
    advance(seconds: number, skySize: () => Point): void {
      if (!flock) {
        wait -= seconds
        if (wait > 0) return
        const sky = skySize()
        flock = launch(sky)
        end = sky.x + SKY_MARGIN
        return
      }
      const { heading, speed, slope } = flock
      flock.time += seconds
      for (const bird of flock.birds) {
        bird.x += heading * speed * seconds
        bird.y += slope * speed * seconds
      }
      if (flock.birds.every((bird) => (heading === 1 ? bird.x > end : bird.x < -SKY_MARGIN))) this.clear()
    },

    /** Ends the current flight. */
    clear(): void {
      if (!flock) return
      flock = null
      wait = between(WAIT)
    },
  }
}
