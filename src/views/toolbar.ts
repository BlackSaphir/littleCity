import { type City, MAX_HOUSES, isNewCity } from '../model'
import { WORLDS, type World } from '../worlds'
import { ZOOMS, type Zoom } from './city'
import { el } from './dom'

export interface ToolbarView {
  element: HTMLElement
  update(city: City): void
  setZoom(zoom: Zoom): void
  setWorld(world: World): void
  focusAddHouse(): void
}

export function createToolbarView(
  onAddHouse: () => void,
  onThemes: () => void,
  onBackup: () => void,
  onDelete: () => void,
  onZoom: (zoom: Zoom) => void,
  onWorld: (world: World) => void,
): ToolbarView {
  const addHouse = el(
    'button',
    { type: 'button', className: 'primary', onclick: onAddHouse, attrs: { 'aria-describedby': 'house-limit' } },
    '+ House',
  )
  const deleteCity = el('button', { type: 'button', onclick: onDelete }, 'Delete city')
  const limit = el('p', { id: 'house-limit', className: 'hint' })
  const zooms = ZOOMS.map((zoom) =>
    el('button', { type: 'button', onclick: () => onZoom(zoom), attrs: { 'aria-label': `Zoom ${zoom}x` } }, `${zoom}x`),
  )
  const worlds = WORLDS.map(({ id, name }) => el('button', { type: 'button', onclick: () => onWorld(id) }, name))
  const element = el(
    'footer',
    { className: 'toolbar' },
    el('h1', {}, 'littleCity'),
    el('div', { className: 'switch', attrs: { role: 'group', 'aria-label': 'City' } }, ...worlds),
    addHouse,
    el('button', { type: 'button', onclick: onThemes }, 'Themes'),
    el('button', { type: 'button', onclick: onBackup }, 'Backup'),
    deleteCity,
    limit,
    el('div', { className: 'switch zoom', attrs: { role: 'group', 'aria-label': 'Zoom' } }, ...zooms),
  )
  return {
    element,
    update(city) {
      const full = city.houses.length >= MAX_HOUSES
      addHouse.disabled = full
      deleteCity.disabled = isNewCity(city)
      limit.textContent = full ? `All ${MAX_HOUSES} plots are taken. Delete a house to build a new one.` : ''
    },
    setZoom(zoom) {
      zooms.forEach((button, i) => button.setAttribute('aria-pressed', String(ZOOMS[i] === zoom)))
    },
    setWorld(world) {
      worlds.forEach((button, i) => button.setAttribute('aria-pressed', String(WORLDS[i].id === world)))
    },
    focusAddHouse() {
      addHouse.focus()
    },
  }
}
