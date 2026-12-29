import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startCity } from '../../src/model'
import { loadCity, loadWorld, parseCity, saveCity, saveWorld, storageKey } from '../../src/storage'
import { sampleCity } from '../sample'

const STORAGE_KEY = storageKey('town')

function memoryStore(raw?: string) {
  const data = new Map<string, string>(raw === undefined ? [] : [[STORAGE_KEY, raw]])
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

const full = () => {
  throw new DOMException('full', 'QuotaExceededError')
}

const warn = vi.spyOn(console, 'warn')
beforeEach(() => void warn.mockReset().mockImplementation(() => {}))
afterEach(() => vi.clearAllMocks())

it('starts with three themes and no houses', () => {
  const { city, canSave } = loadCity(memoryStore(), 'town')
  expect(city.houses).toHaveLength(0)
  expect(city.themes.map((t) => t.name)).toEqual(['Work', 'Free time', 'Health'])
  expect(canSave).toBe(true)
})

it('loads what it saved', () => {
  const store = memoryStore()
  expect(saveCity(store, 'town', sampleCity())).toBe(true)
  expect(loadCity(store, 'town')).toEqual({ city: sampleCity(), canSave: true })
  expect(warn).not.toHaveBeenCalled()
})

it('keeps unreadable data as a backup and starts fresh', () => {
  const store = memoryStore('{"secret task')
  const loaded = loadCity(store, 'town', 1766493088_000)
  expect(loaded).toEqual({ city: startCity(), backupKey: 'littlecity.backup.1766493088', canSave: true })
  expect(Object.fromEntries(store.data)).toEqual({ 'littlecity.backup.1766493088': '{"secret task' })
  expect(warn.mock.calls).toEqual([
    ['[littleCity] Saved data could not be read; backup kept as littlecity.backup.1766493088'],
  ])
})

it('does not overwrite unreadable data that cannot be backed up', () => {
  const store = { ...memoryStore('broken'), setItem: full }
  expect(loadCity(store, 'town').canSave).toBe(false)
  expect(store.data.get(STORAGE_KEY)).toBe('broken')
})

it('reports failed saves and missing storage', () => {
  expect(saveCity({ ...memoryStore(), setItem: full }, 'town', startCity())).toBe(false)
  expect(saveCity(null, 'town', startCity())).toBe(false)
  expect(loadCity(null, 'town')).toEqual({ city: startCity(), canSave: false })
  expect(loadCity({ ...memoryStore(), getItem: full }, 'town').canSave).toBe(false)
})

it('keeps the two cities and their backups apart', () => {
  const store = memoryStore('broken')
  saveCity(store, 'neon', sampleCity())
  expect(loadCity(store, 'neon').city).toEqual(sampleCity())
  loadCity(store, 'town', 5000)
  store.setItem(storageKey('neon'), 'also broken')
  loadCity(store, 'neon', 5000)
  expect(Object.fromEntries(store.data)).toEqual({ 'littlecity.backup.5': 'broken', 'littlecity.neon.backup.5': 'also broken' })
})

it('remembers which city was open, and starts in the green town', () => {
  const store = memoryStore()
  expect(loadWorld(store)).toBe('town')
  saveWorld(store, 'neon')
  expect(loadWorld(store)).toBe('neon')
  store.setItem('littlecity.world', 'atlantis')
  expect(loadWorld(store)).toBe('town')
  expect(loadWorld(null)).toBe('town')
  expect(loadWorld({ ...store, getItem: full })).toBe('town')
  expect(() => saveWorld({ ...store, setItem: full }, 'neon')).not.toThrow()
})

describe('validation', () => {
  // Typed as any, because these tests damage the data on purpose.
  const damaged = (damage: (city: any) => void) => {
    const city = sampleCity()
    damage(city)
    return parseCity(JSON.stringify(city))
  }

  it.each<[string, (city: any) => void]>([
    ['another version', (c) => (c.version = 2)],
    ['missing houses', (c) => delete c.houses],
    ['too many houses', (c) => (c.houses = Array.from({ length: 11 }, (_, i) => ({ ...c.houses[0], id: `${i}` })))],
    ['too many themes', (c) => (c.themes = Array.from({ length: 7 }, (_, i) => ({ ...c.themes[0], id: `${i}` })))],
    ['a house without tasks', (c) => (c.houses[0].tasks = [])],
    ['an empty name', (c) => (c.houses[0].name = ' ')],
    ['a name that is too long', (c) => (c.houses[0].tasks[0].name = 'x'.repeat(41))],
    ['an unknown frequency', (c) => (c.houses[0].tasks[0].frequency = 'monthly')],
    ['a wrong date', (c) => (c.houses[0].tasks[0].doneIn = 5)],
    ['a colour that is not a colour', (c) => (c.themes[0].color = 'url(x)')],
    ['duplicate IDs', (c) => (c.houses[1].id = c.houses[0].id)],
  ])('rejects %s', (_, damage) => {
    expect(damaged(damage)).toBeNull()
  })

  it('rejects damaged subtasks', () => {
    const subtask = { id: 's', name: 'Math', doneIn: null }
    const withSubtasks = (subtasks: unknown) => damaged((c) => (c.houses[0].tasks[0].subtasks = subtasks))
    expect(withSubtasks([subtask])?.houses[0].tasks[0].subtasks).toEqual([subtask])
    expect(withSubtasks('x')).toBeNull()
    expect(withSubtasks([subtask, subtask])).toBeNull()
    expect(withSubtasks([{ ...subtask, doneIn: 5 }])).toBeNull()
    expect(withSubtasks(Array.from({ length: 9 }, (_, i) => ({ ...subtask, id: `${i}` })))).toBeNull()
  })

  it('reads cities saved before there were subtasks', () => {
    const city = damaged((c) => {
      for (const house of c.houses) for (const task of house.tasks) delete task.subtasks
    })
    expect(city).toEqual(sampleCity())
  })

  it('moves houses of an unknown theme to Unassigned and drops unknown fields', () => {
    const city = damaged((c) => {
      c.houses[0].themeId = 'gone'
      c.extra = 1
    })
    expect(city?.houses[0].themeId).toBeNull()
    expect(city).not.toHaveProperty('extra')
  })
})
