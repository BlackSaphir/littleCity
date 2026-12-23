import { type Layout, type Point, depthOf, toScreen } from '../layout'
import { HUMAN_DIRECTIONS, HUMAN_H, HUMAN_VARIANTS, HUMAN_W, STANDING_FRAME, drawHumanSheet } from '../sprites/humans'
import { toDataUrl } from '../sprites/image'
import { WALKER_COUNT, createWalkers, walkerFrame, walkerPosition } from '../walkers'
import { el } from './dom'

/** Longest time between two pictures, so humans do not jump after a pause. */
const MAX_STEP = 0.1

/** Draws the humans into the same layer as the houses, so that both share one depth order. */
export function createWalkersView(world: HTMLElement) {
  const group = createWalkers()
  const elements = Array.from({ length: WALKER_COUNT }, (_, i) => {
    const element = el('div', { className: 'walker', hidden: true, attrs: { 'aria-hidden': 'true' } })
    element.style.backgroundImage = `url(${sheetUrls()[i % HUMAN_VARIANTS.length]})`
    world.append(element)
    return element
  })
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  let origin: Point = { x: 0, y: 0 }
  let request = 0
  let last = 0

  function draw(standing: boolean): void {
    elements.forEach((element, i) => {
      const walker = group.walkers[i]
      element.hidden = !walker
      if (!walker) return
      const ground = walkerPosition(walker)
      const at = toScreen(ground.x, ground.y)
      const frame = standing ? STANDING_FRAME : walkerFrame(walker)
      element.style.left = `${origin.x + at.x - HUMAN_W / 2}px`
      element.style.top = `${origin.y + Math.floor(at.y) - HUMAN_H + 2}px`
      element.style.zIndex = String(depthOf(ground.x, ground.y))
      element.style.backgroundPosition = `${-frame * HUMAN_W}px ${-HUMAN_DIRECTIONS.indexOf(walker.direction) * HUMAN_H}px`
    })
  }

  function tick(time: number): void {
    group.advance(Math.min(MAX_STEP, Math.max(0, (time - last) / 1000)))
    last = time
    draw(false)
    request = requestAnimationFrame(tick)
  }

  /** Walks only if the page can be seen and motion is welcome. */
  function restart(): void {
    cancelAnimationFrame(request)
    if (reducedMotion.matches) draw(true)
    else if (document.visibilityState === 'visible') {
      last = performance.now()
      request = requestAnimationFrame(tick)
    }
  }

  document.addEventListener('visibilitychange', restart)
  reducedMotion.addEventListener('change', restart)

  return {
    /** `nextOrigin` is the back corner of tile (0,0) in the world. */
    setLayout(layout: Layout, nextOrigin: Point): void {
      origin = nextOrigin
      group.setLayout(layout)
      draw(reducedMotion.matches)
      restart()
    },
  }
}

let urls: string[] | null = null
function sheetUrls(): string[] {
  return (urls ??= HUMAN_VARIANTS.map((_, i) => toDataUrl(drawHumanSheet(i))))
}
