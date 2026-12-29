import { type Flock, MAX_FLOCK, birdFrame, createBirds } from '../birds'
import { BIRD_H, BIRD_VARIANTS, BIRD_W, drawBirdSheet } from '../sprites/birds'
import { toDataUrl } from '../sprites/image'
import type { World } from '../worlds'
import type { Animated } from './animation'
import { el } from './dom'

/**
 * Birds over the visible part of the city. The sky is a layer of its own beside the viewport, so
 * birds come from the edge of the window and never make the city scroll further.
 */
export function createSkyView(viewport: HTMLElement): Animated & { element: HTMLElement; setZoom(zoom: number): void; setWorld(world: World): void } {
  const birds = createBirds(BIRD_VARIANTS)
  let sheets: string[] = []
  const elements = Array.from({ length: MAX_FLOCK }, () => el('div', { className: 'bird', hidden: true }))
  const pixels = el('div', { className: 'sky-pixels' }, ...elements)
  const element = el('div', { className: 'sky', attrs: { 'aria-hidden': 'true' } }, pixels)
  let zoom = 1
  let drawn: Flock | null = null
  /** Scroll position when the flock started. */
  let scroll = { x: 0, y: 0 }

  return {
    element,

    setZoom(next) {
      zoom = next
      pixels.style.transform = `scale(${zoom})`
      birds.clear()
    },

    /** Birds in the town, drones in the neon city. */
    setWorld(world) {
      sheets = Array.from({ length: BIRD_VARIANTS }, (_, i) => toDataUrl(drawBirdSheet(i, world)))
      birds.clear()
    },

    advance(seconds) {
      birds.advance(seconds, () => {
        scroll = { x: viewport.scrollLeft, y: viewport.scrollTop }
        return { x: element.clientWidth / zoom, y: element.clientHeight / zoom }
      })
    },

    draw(still) {
      if (still) birds.clear()
      const { flock } = birds
      if (flock !== drawn) {
        elements.forEach((bird, i) => {
          bird.hidden = !flock?.birds[i]
          if (flock) bird.style.backgroundImage = `url(${sheets[flock.variant]})`
        })
        drawn = flock
      }
      if (!flock) return
      // Birds fly over the city, so they move along when it is scrolled.
      const moved = { x: (viewport.scrollLeft - scroll.x) / zoom, y: (viewport.scrollTop - scroll.y) / zoom }
      flock.birds.forEach((bird, i) => {
        const x = Math.round(bird.x - moved.x - BIRD_W / 2)
        const y = Math.round(bird.y - moved.y - BIRD_H / 2)
        elements[i].style.transform = `translate(${x}px, ${y}px)`
        elements[i].style.backgroundPosition = `${-birdFrame(flock, bird) * BIRD_W}px ${flock.heading === 1 ? 0 : -BIRD_H}px`
      })
    },
  }
}
