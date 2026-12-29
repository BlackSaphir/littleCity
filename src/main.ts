import './style.css'
import {
  type City,
  type House,
  type Theme,
  addHouse,
  addTask,
  addTheme,
  deleteHouse,
  deleteTask,
  deleteTheme,
  editHouse,
  editTask,
  editTheme,
  isNewCity,
  setSubtaskDone,
  setTaskDone,
  startCity,
} from './model'
import { nextMidnight, periodKey } from './periods'
import { browserStorage, loadCity, loadWorld, saveCity, saveWorld, storageKey } from './storage'
import { downloadFile, openBackupDialog } from './views/backup'
import { type Zoom, createCityView } from './views/city'
import { confirmDialog, houseDialog } from './views/dialogs'
import { el } from './views/dom'
import { createNotices } from './views/notices'
import { createPanelView } from './views/panel'
import { type ThemesDialog, openThemesDialog } from './views/themes'
import { createToolbarView } from './views/toolbar'
import type { World } from './worlds'

const storage = browserStorage()
let world = loadWorld(storage)
let city: City
/** Cities with changes that could not be saved, so that they survive a visit to the other city. */
const unsaved = new Map<World, City>()
let canSave = true
let warnedAboutSaving = false
/** The day the page shows. */
let drawnDay = ''
let selectedId: string | null = null
let themesDialog: ThemesDialog | null = null

const cityView = createCityView(select)
const notices = createNotices()
const toolbar = createToolbarView(buildHouse, manageThemes, manageBackup, removeCity, setZoom, visit)
const panel = createPanelView({
  close: closePanel,
  assignTheme: (houseId, themeId) => commit(editHouse(city, houseId, { themeId })),
  editHouse: changeHouse,
  deleteHouse: removeHouse,
  addTask: (houseId, input) => commit(addTask(city, houseId, input)),
  editTask: (houseId, taskId, input) => commit(editTask(city, houseId, taskId, input)),
  deleteTask: (houseId, taskId) => commit(deleteTask(city, houseId, taskId)),
  setTaskDone: (houseId, taskId, done) => commit(setTaskDone(city, houseId, taskId, done, new Date())),
  setSubtaskDone: (houseId, taskId, subtaskId, done) =>
    commit(setSubtaskDone(city, houseId, taskId, subtaskId, done, new Date())),
})
const welcome = el(
  'section',
  { className: 'welcome', attrs: { 'aria-label': 'Welcome' } },
  el('h2', {}, 'Build your first house'),
  el('p', {}, 'Each house stands for something you do every day or every week, like the gym or meeting friends.'),
  el('button', { type: 'button', className: 'primary', onclick: buildHouse }, 'Build a house'),
)

document.querySelector('#app')!.append(notices.element, cityView.element, cityView.sky, welcome, panel.element, toolbar.element)

function load(): void {
  const loaded = loadCity(storage, world)
  city = unsaved.get(world) ?? loaded.city
  canSave = loaded.canSave
  if (loaded.backupKey) {
    notices.show(
      `backup-${world}`,
      `Your saved city could not be read, so a new one was started. The old data is kept in this browser as "${loaded.backupKey}".`,
    )
  }
  if (canSave && !unsaved.has(world)) notices.clear('saving')
  else showSavingProblem()
}

function showSavingProblem(): void {
  notices.show('saving', 'Your city cannot be saved in this browser right now. Changes will be lost when you close this page.')
  if (!warnedAboutSaving) console.warn('[littleCity] The city could not be saved')
  warnedAboutSaving = true
}

/** The only way the city changes: new state, save, draw. */
function commit(next: City): void {
  city = next
  if (canSave && saveCity(storage, world, city)) {
    unsaved.delete(world)
    notices.clear('saving')
    warnedAboutSaving = false
  } else {
    unsaved.set(world, city)
    showSavingProblem()
  }
  render()
}

function render(): void {
  const now = new Date()
  drawnDay = periodKey('daily', now)
  if (!city.houses.some((h) => h.id === selectedId)) selectedId = null
  welcome.hidden = city.houses.length > 0
  document.documentElement.dataset.world = world
  toolbar.setWorld(world)
  toolbar.update(city)
  // The panel changes the space for the city, so it goes first.
  panel.update(city, selectedId, now)
  cityView.update(city, selectedId, now, world)
  themesDialog?.update(city)
}

/** Opens the other city. */
function visit(next: World): void {
  if (next === world) return
  world = next
  selectedId = null
  saveWorld(storage, world)
  load()
  render()
}

function select(houseId: string): void {
  selectedId = houseId
  render()
  cityView.reveal(houseId)
  panel.focus()
}

function closePanel(): void {
  const houseId = selectedId
  selectedId = null
  render()
  if (houseId) cityView.focusHouse(houseId)
}

async function buildHouse(): Promise<void> {
  const built = await houseDialog(city, world, null, (values) => commit(addHouse(city, values)))
  if (built) select(city.houses[city.houses.length - 1].id)
}

async function changeHouse(house: House): Promise<void> {
  await houseDialog(city, world, house, ({ name, style, themeId }) => commit(editHouse(city, house.id, { name, style, themeId })))
  panel.focusKey('edit-house')
}

async function removeHouse(house: House): Promise<void> {
  const tasks = house.tasks.length === 1 ? 'its task' : `its ${house.tasks.length} tasks`
  const confirmed = await confirmDialog(
    'Delete house?',
    `"${house.name}" and ${tasks} will be deleted. This cannot be undone.`,
    'Delete house',
  )
  if (!confirmed) return panel.focusKey('delete-house')
  commit(deleteHouse(city, house.id))
  toolbar.focusAddHouse()
}

async function manageThemes(): Promise<void> {
  themesDialog = openThemesDialog(city, {
    addTheme: (input) => commit(addTheme(city, input)),
    editTheme: (themeId, input) => commit(editTheme(city, themeId, input)),
    deleteTheme: removeTheme,
  })
  await themesDialog.closed
  themesDialog = null
}

async function removeTheme(theme: Theme): Promise<void> {
  const count = city.houses.filter((h) => h.themeId === theme.id).length
  const effect =
    count === 0 ? 'It has no houses.'
    : count === 1 ? 'Its house will move to Unassigned and keep its tasks.'
    : `Its ${count} houses will move to Unassigned and keep their tasks.`
  if (await confirmDialog('Delete theme?', `"${theme.name}" will be deleted. ${effect}`, 'Delete theme')) {
    commit(deleteTheme(city, theme.id))
  }
}

async function manageBackup(): Promise<void> {
  await openBackupDialog({ exportCity, importCity })
}

function exportCity(): void {
  downloadFile(`littlecity-${world === 'neon' ? 'neon-' : ''}${periodKey('daily', new Date())}.json`, JSON.stringify(city, null, 2))
}

async function importCity(imported: City): Promise<boolean> {
  if (!isNewCity(city)) {
    const confirmed = await confirmDialog(
      'Replace your city?',
      `Your city (${contents(city)}) will be replaced by the one from the file (${contents(imported)}). This cannot be undone.`,
      'Replace city',
    )
    if (!confirmed) return false
  }
  selectedId = null
  commit(imported)
  return true
}

async function removeCity(): Promise<void> {
  const confirmed = await confirmDialog(
    'Are you sure you want to delete your city?',
    `Your city (${contents(city)}) and all its tasks will be deleted. This cannot be undone. To keep a copy, export it with "Backup" first.`,
    'Delete city',
  )
  if (!confirmed) return
  selectedId = null
  commit(startCity())
  toolbar.focusAddHouse()
}

function contents({ houses, themes }: City): string {
  const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`
  return `${count(houses.length, 'house')}, ${count(themes.length, 'theme')}`
}

function setZoom(zoom: Zoom): void {
  cityView.setZoom(zoom)
  toolbar.setZoom(zoom)
}

function reload(): void {
  unsaved.delete(world)
  load()
  render()
}

/** Draws the page again when a new day has begun. Saved data does not need to change. */
function refreshDay(): void {
  if (periodKey('daily', new Date()) !== drawnDay) render()
}

function watchDay(): void {
  refreshDay()
  // Checks at least once a minute, because timers stop while a computer sleeps.
  const untilMidnight = nextMidnight(new Date()).getTime() - Date.now()
  setTimeout(watchDay, Math.min(untilMidnight, 60_000))
}

// Safari does not focus a clicked button, so a dialog could not return the focus to it.
document.addEventListener(
  'click',
  (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null
    if (button && button !== document.activeElement) button.focus({ preventScroll: true })
  },
  true,
)

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshDay()
})

document.addEventListener('keydown', (event) => {
  // An open dialog handles Escape itself.
  if (event.key === 'Escape' && selectedId && !document.querySelector('dialog[open]')) closePanel()
})

// Another tab changed the city; the key is null when all data was cleared.
window.addEventListener('storage', (event) => {
  if (event.key === storageKey(world) || event.key === null) reload()
})

// A page restored by the back button missed changes from other tabs.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) reload()
})

load()
setZoom(2)
render()
watchDay()
