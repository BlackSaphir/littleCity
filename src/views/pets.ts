import { type Layout, type Point, depthOf, toScreen } from '../layout'
import { SITTING_FRAME, createPets, looksRight, petFrame } from '../pets'
import { toDataUrl } from '../sprites/image'
import { drawPetSheet, petSize } from '../sprites/pets'
import { walkerPosition } from '../walkers'
import type { World } from '../worlds'
import type { Animated } from './animation'
import { el } from './dom'

/** The cat and the dog, in the same layer as the houses and humans. */
export function createPetsView(world: HTMLElement): Animated & { setLayout(layout: Layout, origin: Point, world: World): void } {
  const group = createPets()
  const views = group.pets.map((pet) => {
    const element = el('div', { className: `pet ${pet.kind}`, hidden: true, attrs: { 'aria-hidden': 'true' } })
    const size = petSize(pet.kind)
    element.style.width = `${size.width}px`
    element.style.height = `${size.height}px`
    world.append(element)
    return { pet, element, size }
  })
  let origin: Point = { x: 0, y: 0 }

  return {
    /** `nextOrigin` is the back corner of tile (0,0) in the world. */
    setLayout(layout, nextOrigin, look) {
      origin = nextOrigin
      group.setLayout(layout)
      for (const { pet, element } of views) element.style.backgroundImage = `url(${toDataUrl(drawPetSheet(pet.kind, look))})`
    },

    advance: group.advance,

    draw(still) {
      for (const { pet, element, size } of views) {
        const { walker } = pet
        element.hidden = !walker
        if (!walker) continue
        const { style } = element
        const ground = walkerPosition(walker)
        const at = toScreen(ground.x, ground.y)
        const frame = still ? SITTING_FRAME : petFrame(pet)
        style.left = `${origin.x + Math.round(at.x - size.width / 2)}px`
        style.top = `${origin.y + Math.floor(at.y) - size.height + 2}px`
        style.zIndex = String(depthOf(ground.x, ground.y))
        style.backgroundPosition = `${-frame * size.width}px ${looksRight(walker) ? 0 : -size.height}px`
      }
    },
  }
}
