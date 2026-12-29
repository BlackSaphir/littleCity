import { type Layout, PLOT_TILES, TILE_H, TILE_W, depthOf, layoutCity, noise, plotCentre, toScreen } from '../layout'
import type { City, House } from '../model'
import { SOIL_H, drawGround } from '../sprites/ground'
import { isDone, progress } from '../periods'
import { HOUSE_ANCHOR, HOUSE_H, HOUSE_W, litWindows } from '../sprites/houses'
import { houseSprite, toDataUrl } from '../sprites/image'
import type { World } from '../worlds'
import { el, svg } from './dom'
import { TREE_H, TREE_VARIANTS, TREE_W, drawTree } from '../sprites/trees'
import { createDucksView } from './ducks'
import { createPetsView } from './pets'
import { createSkyView } from './sky'
import { animate } from './animation'
import { createWalkersView } from './walkers'

export type Zoom = 1 | 2 | 3
export const ZOOMS: readonly Zoom[] = [1, 2, 3]

/** Room above the ground for houses at the back, in art pixels. */
const HEADROOM = 64
/** Space around the city in screen pixels. */
const MARGIN = 24
/** Distance between a district and its label, in art pixels. */
const LABEL_GAP = 6
const STREET_LABEL_GAP = 2

export interface CityView {
  element: HTMLElement
  /** Lies over the visible part of the city. */
  sky: HTMLElement
  update(city: City, selectedId: string | null, now: Date, world: World): void
  setZoom(zoom: Zoom): void
  focusHouse(id: string): void
  reveal(id: string): void
}

interface HouseElements {
  wrapper: HTMLElement
  image: HTMLImageElement
  button: HTMLButtonElement
  outlines: SVGElement[]
  /** World and style that the outline belongs to. */
  look: string | null
}

export function createCityView(onSelect: (houseId: string) => void): CityView {
  const ground = el('img', { className: 'ground', alt: '', draggable: false })
  const world = el('div', { className: 'world' }, ground)
  const labels = el('div', { className: 'labels' })
  const stage = el('div', { className: 'stage' }, world, labels)
  const element = el('main', { className: 'viewport', attrs: { 'aria-label': 'City' } }, stage)

  const walkers = createWalkersView(world)
  const pets = createPetsView(world)
  const ducks = createDucksView(world)
  const sky = createSkyView(element)
  const animation = animate([walkers, pets, ducks, sky])
  const houses = new Map<string, HouseElements>()
  let trees: HTMLElement[] = []
  let layout: Layout | null = null
  let layoutKey = ''
  let drawnWorld: World | null = null
  let zoom: Zoom = 1

  function createHouse(id: string): HouseElements {
    const image = el('img', { alt: '', draggable: false, width: HOUSE_W, height: HOUSE_H })
    const button = el('button', { type: 'button', onclick: () => onSelect(id) })
    const outlines = ['outline-back', 'outline-front'].map((name) => svg('polygon', { class: name }))
    const highlight = svg(
      'svg',
      { class: 'highlight', viewBox: `0 0 ${HOUSE_W} ${HOUSE_H}`, 'aria-hidden': 'true' },
      ...outlines,
    )
    const wrapper = el('div', { className: 'house', data: { houseId: id } }, image, button, highlight)
    world.append(wrapper)
    return { wrapper, image, button, outlines, look: null }
  }

  function updateHouse(house: House, selected: boolean, now: Date, world: World): void {
    let parts = houses.get(house.id)
    if (!parts) houses.set(house.id, (parts = createHouse(house.id)))
    const total = house.tasks.length
    const done = house.tasks.filter((task) => isDone(task, now)).length
    const lit = litWindows(done, total, house.tasks.reduce((sum, task) => sum + progress(task, now), 0))
    const sprite = houseSprite(house.style, lit, world)
    if (parts.image.src !== sprite.url) parts.image.src = sprite.url
    parts.wrapper.dataset.lit = String(lit)
    const look = `${world}/${house.style}`
    if (parts.look !== look) {
      parts.button.style.clipPath = `polygon(${sprite.outline.map(([x, y]) => `${x}px ${y}px`).join(',')})`
      const points = sprite.outline.map((p) => p.join(',')).join(' ')
      for (const outline of parts.outlines) outline.setAttribute('points', points)
      parts.look = look
    }
    parts.button.setAttribute('aria-label', `${house.name}, ${done} of ${total} ${total === 1 ? 'task' : 'tasks'} done`)
    parts.wrapper.classList.toggle('selected', selected)
  }

  function place(next: Layout, look: World): void {
    const originX = (next.height * TILE_W) / 2
    const width = ((next.width + next.height) * TILE_W) / 2
    const height = HEADROOM + ((next.width + next.height) * TILE_H) / 2 + SOIL_H
    world.style.width = `${width}px`
    world.style.height = `${height}px`
    ground.src = toDataUrl(drawGround(next, look))
    ground.style.top = `${HEADROOM}px`

    for (const plot of next.districts.flatMap((d) => d.plots)) {
      const wrapper = plot.houseId === null ? undefined : houses.get(plot.houseId)?.wrapper
      if (!wrapper) continue
      const centre = plotCentre(plot)
      const at = toScreen(centre.x, centre.y)
      wrapper.style.left = `${originX + at.x - HOUSE_ANCHOR.x}px`
      wrapper.style.top = `${HEADROOM + at.y - HOUSE_ANCHOR.y}px`
      wrapper.style.zIndex = String(depthOf(centre.x, centre.y))
    }

    for (const tree of trees) tree.remove()
    // Street furniture stands less close together than trees.
    const places = look === 'neon' ? next.trees.filter(({ x, y }) => noise(y, x) > 0.35) : next.trees
    trees = places.map(({ x, y }) => {
      const at = toScreen(x + 0.5, y + 0.5)
      const src = treeUrls(look)[(x * 3 + y) % TREE_VARIANTS[look]]
      const tree = el('img', { className: 'tree', src, alt: '', draggable: false, width: TREE_W, height: TREE_H })
      tree.style.left = `${originX + at.x - TREE_W / 2}px`
      tree.style.top = `${HEADROOM + at.y - TREE_H + 3}px`
      tree.style.zIndex = String(depthOf(x + 0.5, y + 0.5))
      return tree
    })
    world.append(...trees)

    const origin = { x: originX, y: HEADROOM }
    walkers.setLayout(next, origin, look)
    pets.setLayout(next, origin, look)
    ducks.setLayout(next, origin, look)
    animation.refresh()

    labels.replaceChildren(
      ...next.districts.map((district) => {
        const label = el('h2', { className: 'district-label', title: district.name }, district.name)
        label.style.setProperty('--theme', district.color)
        return label
      }),
    )
  }

  /** Labels keep their size, so only their position depends on the zoom. */
  function placeLabels(next: Layout): void {
    const originX = (next.height * TILE_W) / 2
    const worldWidth = (((next.width + next.height) * TILE_W) / 2) * zoom
    const worldHeight = (HEADROOM + ((next.width + next.height) * TILE_H) / 2 + SOIL_H) * zoom
    let [minX, maxX, maxY] = [0, worldWidth, worldHeight]
    next.districts.forEach((district, i) => {
      const label = labels.children[i] as HTMLElement
      const left = district.column === 0
      const first = district.plots[0]
      // Left: outside the back edge, clear of the windows of a tall house in the next district.
      // Right: in front, just below the wall of the outermost house.
      const edge = left
        ? toScreen(first.x - 1, first.y)
        : toScreen(first.x + PLOT_TILES, first.y + 1.5)
      const x = (originX + edge.x) * zoom
      const y = (HEADROOM + edge.y) * zoom
      const labelX = Math.round(left ? x - LABEL_GAP * zoom - label.offsetWidth : x + STREET_LABEL_GAP * zoom)
      const labelY = Math.round(left ? y - LABEL_GAP * zoom - label.offsetHeight : y + STREET_LABEL_GAP * zoom)
      label.style.left = `${labelX}px`
      label.style.top = `${labelY}px`
      minX = Math.min(minX, labelX)
      maxX = Math.max(maxX, labelX + label.offsetWidth)
      maxY = Math.max(maxY, labelY + label.offsetHeight)
    })
    world.style.transform = `scale(${zoom})`
    stage.style.width = `${maxX - minX}px`
    stage.style.height = `${maxY}px`
    stage.style.padding = `${MARGIN}px`
    const offset = `${MARGIN - minX}px`
    world.style.left = offset
    labels.style.left = offset
  }

  function reveal(id: string): void {
    houses.get(id)?.wrapper.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  function scrollToCentre(): void {
    element.scrollLeft = (element.scrollWidth - element.clientWidth) / 2
    element.scrollTop = (element.scrollHeight - element.clientHeight) / 2
  }

  return {
    element,
    sky: sky.element,

    update(city, selectedId, now, world) {
      const ids = new Set(city.houses.map((house) => house.id))
      for (const [id, parts] of houses) {
        if (ids.has(id)) continue
        parts.wrapper.remove()
        houses.delete(id)
      }
      for (const house of city.houses) updateHouse(house, house.id === selectedId, now, world)

      const next = layoutCity(city)
      const key = JSON.stringify(next)
      const arrived = world !== drawnWorld
      if (key === layoutKey && !arrived) return
      if (arrived) sky.setWorld(world)
      drawnWorld = world
      layout = next
      layoutKey = key
      place(next, world)
      placeLabels(next)
      if (arrived) scrollToCentre()
      // A change of theme can move the open house to the other end of the city.
      if (selectedId) reveal(selectedId)
    },

    setZoom(next) {
      const centreX = (element.scrollLeft + element.clientWidth / 2) / element.scrollWidth
      const centreY = (element.scrollTop + element.clientHeight / 2) / element.scrollHeight
      zoom = next
      sky.setZoom(next)
      if (!layout) return
      placeLabels(layout)
      element.scrollLeft = centreX * element.scrollWidth - element.clientWidth / 2
      element.scrollTop = centreY * element.scrollHeight - element.clientHeight / 2
    },

    focusHouse(id) {
      houses.get(id)?.button.focus()
    },

    reveal,
  }
}

const urls: Partial<Record<World, string[]>> = {}
function treeUrls(world: World): string[] {
  return (urls[world] ??= Array.from({ length: TREE_VARIANTS[world] }, (_, i) => toDataUrl(drawTree(i, world))))
}
