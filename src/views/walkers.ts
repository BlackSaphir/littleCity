import { type Layout, type Point, depthOf, toScreen } from '../layout'
import { HUMAN_DIRECTIONS, HUMAN_H, HUMAN_LOOKS, HUMAN_W, STANDING_FRAME, drawHumanSheet } from '../sprites/humans'
import { toDataUrl } from '../sprites/image'
import { createWalkers, walkerFrame, walkerPosition } from '../walkers'
import type { World } from '../worlds'
import type { Animated } from './animation'
import { el } from './dom'

/** Draws the humans into the same layer as the houses, so that both share one depth order. */
export function createWalkersView(world: HTMLElement): Animated & { setLayout(layout: Layout, origin: Point, world: World): void } {
  const group = createWalkers()
  let sheets: string[] = []
  let dressed: World | null = null
  const elements: HTMLElement[] = []
  let origin: Point = { x: 0, y: 0 }

  return {
    /** `nextOrigin` is the back corner of tile (0,0) in the world. */
    setLayout(layout, nextOrigin, look) {
      origin = nextOrigin
      group.setLayout(layout)
      for (const element of elements.splice(group.walkers.length)) element.remove()
      while (elements.length < group.walkers.length) {
        const element = el('div', { className: 'walker', attrs: { 'aria-hidden': 'true' } })
        world.append(element)
        elements.push(element)
      }
      if (dressed !== look) sheets = HUMAN_LOOKS[look].map((_, i) => toDataUrl(drawHumanSheet(i, look)))
      dressed = look
      elements.forEach((element, i) => {
        element.style.backgroundImage = `url(${sheets[i % sheets.length]})`
      })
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
