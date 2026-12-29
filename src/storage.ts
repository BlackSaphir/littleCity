import {
  type City,
  type House,
  MAX_HOUSES,
  MAX_NAME,
  MAX_SUBTASKS,
  MAX_TASKS,
  MAX_THEMES,
  type Subtask,
  type Task,
  type Theme,
  startCity,
} from './model'
import { WORLDS, type World } from './worlds'

/** The green town keeps the key from the time when it was the only city. */
const STORAGE_KEYS: Record<World, string> = { town: 'littlecity.v1', neon: 'littlecity.neon.v1' }
const BACKUP_PREFIXES: Record<World, string> = { town: 'littlecity.backup.', neon: 'littlecity.neon.backup.' }
/** The city that was open last. */
const WORLD_KEY = 'littlecity.world'

export const storageKey = (world: World) => STORAGE_KEYS[world]

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface Loaded {
  city: City
  /** Set when saved data could not be read and was copied to this key. */
  backupKey?: string
  /** False when saving is impossible, or would destroy data that has no backup. */
  canSave: boolean
}

/** localStorage, or null where the browser blocks it. */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function loadWorld(store: Store | null): World {
  try {
    const saved = store?.getItem(WORLD_KEY)
    return WORLDS.find(({ id }) => id === saved)?.id ?? 'town'
  } catch {
    return 'town'
  }
}

export function saveWorld(store: Store | null, world: World): void {
  try {
    store?.setItem(WORLD_KEY, world)
  } catch {
    // Only the next visit starts in the other city.
  }
}

export function loadCity(store: Store | null, world: World, now = Date.now()): Loaded {
  const key = STORAGE_KEYS[world]
  let raw: string | null
  try {
    if (!store) return { city: startCity(), canSave: false }
    raw = store.getItem(key)
  } catch {
    return { city: startCity(), canSave: false }
  }
  if (raw === null) return { city: startCity(), canSave: true }

  const city = parseCity(raw)
  if (city) return { city, canSave: true }

  const backupKey = `${BACKUP_PREFIXES[world]}${Math.floor(now / 1000)}`
  try {
    store.setItem(backupKey, raw)
    store.removeItem(key)
  } catch {
    console.warn('[littleCity] Saved data could not be read or backed up; it was left as it is')
    return { city: startCity(), canSave: false }
  }
  console.warn(`[littleCity] Saved data could not be read; backup kept as ${backupKey}`)
  return { city: startCity(), backupKey, canSave: true }
}

/** Returns false if the city could not be saved. */
export function saveCity(store: Store | null, world: World, city: City): boolean {
  try {
    if (!store) return false
    store.setItem(STORAGE_KEYS[world], JSON.stringify(city))
    return true
  } catch {
    return false
  }
}

/** Reads a saved city, keeping only known fields. Returns null if anything is wrong. */
export function parseCity(raw: string): City | null {
  try {
    const data = record(JSON.parse(raw))
    check(data.version === 1)
    const themes = list(data.themes, 0, MAX_THEMES).map(parseTheme)
    const themeIds = new Set(themes.map((t) => t.id))
    const houses = list(data.houses, 0, MAX_HOUSES).map((value) => parseHouse(value, themeIds))
    unique(themes)
    unique(houses)
    return { version: 1, houses, themes }
  } catch {
    return null
  }
}

function parseTheme(value: unknown): Theme {
  const { id, name, color } = record(value)
  check(typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color))
  return { id: parseId(id), name: parseName(name), color }
}

function parseHouse(value: unknown, themeIds: Set<string>): House {
  const { id, name, style, themeId, tasks } = record(value)
  check(typeof style === 'number' && Number.isInteger(style) && style >= 0)
  check(themeId === null || typeof themeId === 'string')
  const parsed = list(tasks, 1, MAX_TASKS).map(parseTask)
  unique(parsed)
  return {
    id: parseId(id),
    name: parseName(name),
    style,
    themeId: themeId !== null && themeIds.has(themeId) ? themeId : null,
    tasks: parsed,
  }
}

function parseTask(value: unknown): Task {
  // Cities saved before there were subtasks do not have the field.
  const { id, name, frequency, doneIn, subtasks = [] } = record(value)
  check(frequency === 'daily' || frequency === 'weekly')
  const parsed = list(subtasks, 0, MAX_SUBTASKS).map(parseSubtask)
  unique(parsed)
  const ownDoneIn = parseDoneIn(doneIn)
  return { id: parseId(id), name: parseName(name), frequency, doneIn: parsed.length > 0 ? null : ownDoneIn, subtasks: parsed }
}

function parseSubtask(value: unknown): Subtask {
  const { id, name, doneIn } = record(value)
  return { id: parseId(id), name: parseName(name), doneIn: parseDoneIn(doneIn) }
}

function parseDoneIn(value: unknown): string | null {
  check(value === null || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)))
  return value
}

function parseId(value: unknown): string {
  check(typeof value === 'string' && value !== '')
  return value
}

function parseName(value: unknown): string {
  check(typeof value === 'string' && value.trim() !== '' && Array.from(value).length <= MAX_NAME)
  return value
}

function check(ok: boolean): asserts ok {
  if (!ok) throw new Error('Invalid data')
}

function record(value: unknown): Record<string, unknown> {
  check(typeof value === 'object' && value !== null)
  return value as Record<string, unknown>
}

function list(value: unknown, min: number, max: number): unknown[] {
  check(Array.isArray(value) && value.length >= min && value.length <= max)
  return value
}

function unique(items: { id: string }[]): void {
  check(new Set(items.map((item) => item.id)).size === items.length)
}
