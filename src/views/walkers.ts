import { type Layout, type Point, depthOf, toScreen } from '../layout'
import { HUMAN_DIRECTIONS, HUMAN_H, HUMAN_VARIANTS, HUMAN_W, STANDING_FRAME, drawHumanSheet } from '../sprites/humans'
import { toDataUrl } from '../sprites/image'
import { createWalkers, walkerFrame, walkerPosition } from '../walkers'
import type { Animated } from './animation'
import { el } from './dom'

/** Draws the humans into the same layer as the houses, so that both share one depth order. */
export function createWalkersView(world: HTMLElement): Animated & { setLayout(layout: Layout, origin: Point): void } {
  const group = createWalkers()
  const sheets = HUMAN_VARIANTS.map((_, i) => toDataUrl(drawHumanSheet(i)))
  const elements: HTMLElement[] = []
  let origin: Point = { x: 0, y: 0 }

  return {
    /** `nextOrigin` is the back corner of tile (0,0) in the world. */
    setLayout(layout, nextOrigin) {
      origin = nextOrigin
      group.setLayout(layout)
      for (const element of elements.splice(group.walkers.length)) element.remove()
      while (elements.length < group.walkers.length) {
        const element = el('div', { className: 'walker', attrs: { 'aria-hidden': 'true' } })
        element.style.backgroundImage = `url(${sheets[elements.length % sheets.length]})`
        world.append(element)
        elements.push(element)
      }
    },

    advance: group.advance,

    draw(still) {
      group.walkers.forEach((walker, i) => {
        const { style } = elements[i]
        const ground = walkerPosition(walker)
        const at = toScreen(ground.x, ground.y)
        const frame = still ? STANDING_FRAME : walkerFrame(walker)
        style.left = `${origin.x + at.x - HUMAN_W / 2}px`
        style.top = `${origin.y + Math.floor(at.y) - HUMAN_H + 2}px`
        style.zIndex = String(depthOf(ground.x, ground.y))
        style.backgroundPosition = `${-frame * HUMAN_W}px ${-HUMAN_DIRECTIONS.indexOf(walker.direction) * HUMAN_H}px`
      })
    },
  }
}
