import { type Visit, createDucks, isAway, isDabbling } from '../ducks'
import { type Layout, type Point, depthOf, toScreen } from '../layout'
import {
  DABBLE_FRAME,
  DUCK_H,
  DUCK_LOOKS,
  DUCK_W,
  SPARKLE_FRAMES,
  SPARKLE_SIZE,
  drawDuckSheet,
  drawSparkleSheet,
} from '../sprites/ducks'
import { toDataUrl } from '../sprites/image'
import type { World } from '../worlds'
import type { Animated } from './animation'
import { el } from './dom'

/** Changes of the water around a duck per second. */
const RIPPLE_SPEED = 2.5
/** Seconds of one sparkle, and from one to the next. */
const SPARKLE_TIME = 0.5
const SPARKLE_EVERY = 1.6
/** Centres of the sparkles on the duck: the first one in the middle, as it appears and leaves. */
const SPARKLES = [
  [5, 4],
  [9, 1],
  [2, 3],
  [7, 5],
] as const

/** Ducks share the layer of the houses and trees, which can hide them. */
export function createDucksView(world: HTMLElement): Animated & { setLayout(layout: Layout, origin: Point, world: World): void } {
  const group = createDucks()
  const sparkle = el('div', { className: 'sparkle' })
  sparkle.style.backgroundImage = `url(${toDataUrl(drawSparkleSheet())})`
  let elements: HTMLElement[] = []
  let origin: Point = { x: 0, y: 0 }
  let time = 0

  function drawSparkle({ age, left }: Visit, still: boolean): void {
    const leaving = left < SPARKLE_TIME
    const time = leaving ? SPARKLE_TIME - left : age % SPARKLE_EVERY
    sparkle.hidden = still || time >= SPARKLE_TIME
    if (sparkle.hidden) return
    const [x, y] = SPARKLES[leaving ? 0 : Math.floor(age / SPARKLE_EVERY) % SPARKLES.length]
    const frame = Math.floor((time / SPARKLE_TIME) * SPARKLE_FRAMES)
    sparkle.style.left = `${x - 2}px`
    sparkle.style.top = `${y - 2}px`
    sparkle.style.backgroundPosition = `${-frame * SPARKLE_SIZE}px 0`
  }

  return {
    /** `nextOrigin` is the back corner of tile (0,0) in the world. */
    setLayout(layout, nextOrigin, look) {
      const sheets = DUCK_LOOKS[look].map((_, i) => toDataUrl(drawDuckSheet(i, look)))
      origin = nextOrigin
      group.setLayout(layout)
      for (const element of elements) element.remove()
      elements = group.ducks.map((duck) => {
        const element = el('div', { className: 'duck', attrs: { 'aria-hidden': 'true' } })
        element.style.backgroundImage = `url(${sheets[duck.variant]})`
        if (duck.visit) {
          element.classList.add('golden')
          element.append(sparkle)
        }
        return element
      })
      world.append(...elements)
    },

    advance(seconds) {
      time += seconds
      group.advance(seconds)
    },

    draw(still) {
      group.ducks.forEach((duck, i) => {
        const { style } = elements[i]
        elements[i].hidden = isAway(duck)
        if (isAway(duck)) return
        if (duck.visit) drawSparkle(duck.visit, still)
        const at = toScreen(duck.at.x, duck.at.y)
        const ripple = Math.floor(time * RIPPLE_SPEED + i / 2) % 2
        const frame = still ? 0 : isDabbling(duck) ? DABBLE_FRAME : ripple
        style.left = `${origin.x + Math.round(at.x - DUCK_W / 2)}px`
        style.top = `${origin.y + Math.round(at.y) - DUCK_H + 2}px`
        style.zIndex = String(depthOf(duck.at.x, duck.at.y))
        style.backgroundPosition = `${-frame * DUCK_W}px ${duck.heading === 1 ? 0 : -DUCK_H}px`
      })
    },
  }
}
