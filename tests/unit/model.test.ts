import { describe, expect, it } from 'vitest'
import {
  type City,
  MAX_HOUSES,
  MAX_TASKS,
  addHouse,
  addTask,
  cleanName,
  createId,
  deleteHouse,
  deleteTask,
  editHouse,
  editTask,
  setSubtaskDone,
  setTaskDone,
  startCity,
} from '../../src/model'
import { isDone, progress } from '../../src/periods'

const build = (city: City, name = 'Gym', id?: string) =>
  addHouse(city, { name, style: 1, themeId: 'health', frequency: 'weekly' }, id)

describe('names', () => {
  it('are trimmed and limited to 40 characters', () => {
    expect(cleanName('  Gym ')).toBe('Gym')
    expect(cleanName('x'.repeat(50))).toBe('x'.repeat(40))
    expect(cleanName(`${'x'.repeat(39)}🏠🏠`)).toBe(`${'x'.repeat(39)}🏠`)
  })

  it('must not be empty', () => {
    expect(() => cleanName('   ')).toThrow('enter a name')
    expect(() => build(startCity(), '')).toThrow('enter a name')
    const city = build(startCity(), 'Gym', 'gym')
    expect(() => editHouse(city, 'gym', { name: ' ' })).toThrow('enter a name')
    expect(() => addTask(city, 'gym', { name: '', frequency: 'daily' })).toThrow('enter a name')
  })
})

describe('houses', () => {
  it('start with one task that copies the name', () => {
    const before = startCity()
    const city = build(before, ' Meet friends ')
    expect(before.houses).toHaveLength(0)
    expect(city.houses[0]).toMatchObject({
      name: 'Meet friends',
      tasks: [{ name: 'Meet friends', frequency: 'weekly', doneIn: null }],
    })
  })

  it('are limited to 10', () => {
    let city = startCity()
    for (let i = 0; i < MAX_HOUSES; i++) city = build(city)
    expect(city.houses).toHaveLength(10)
    expect(() => build(city)).toThrow('full')
  })

  it('can be edited and deleted', () => {
    const city = build(build(startCity(), 'Gym', 'a'), 'Guitar', 'b')
    const edited = editHouse(city, 'a', { name: 'Sport', style: 3 })
    expect(edited.houses[0]).toMatchObject({ name: 'Sport', style: 3, tasks: [{ name: 'Gym' }] })
    expect(edited.houses[1]).toBe(city.houses[1])
    expect(deleteHouse(edited, 'a').houses.map((h) => h.id)).toEqual(['b'])
    expect(() => editHouse(city, 'gone', { name: 'x' })).toThrow('no longer exists')
  })
})

describe('tasks', () => {
  it('are limited to 1 to 8 per house', () => {
    let city = build(startCity(), 'Gym', 'gym')
    expect(() => deleteTask(city, 'gym', city.houses[0].tasks[0].id)).toThrow('at least one')
    while (city.houses[0].tasks.length < MAX_TASKS) city = addTask(city, 'gym', { name: 'Legs', frequency: 'daily' })
    expect(() => addTask(city, 'gym', { name: 'Back', frequency: 'daily' })).toThrow('up to 8')
    expect(deleteTask(city, 'gym', city.houses[0].tasks[0].id).houses[0].tasks).toHaveLength(7)
  })

  it('keep their done state when renamed and lose it when the frequency changes', () => {
    const city = build(startCity(), 'Gym', 'gym')
    const task = { ...city.houses[0].tasks[0], doneIn: '2026-12-21' }
    city.houses[0].tasks = [task]
    const renamed = editTask(city, 'gym', task.id, { name: 'Legs', frequency: 'weekly' })
    expect(renamed.houses[0].tasks[0]).toMatchObject({ name: 'Legs', doneIn: '2026-12-21' })
    const daily = editTask(city, 'gym', task.id, { name: 'Legs', frequency: 'daily' })
    expect(daily.houses[0].tasks[0]).toMatchObject({ frequency: 'daily', doneIn: null })
  })
})

describe('subtasks', () => {
  const now = new Date(2026, 11, 23, 12)
  const named = (...names: string[]) => names.map((name) => ({ id: null, name }))
  const learning = () =>
    addHouse(
      startCity(),
      { name: 'Learning', style: 0, themeId: null, frequency: 'daily', subtasks: named(' Math ', '', 'Programming') },
      'h',
    )
  const first = (city: City) => city.houses[0].tasks[0]

  it('are created with the task, without empty ones', () => {
    expect(first(learning()).subtasks.map((s) => s.name)).toEqual(['Math', 'Programming'])
    const city = addTask(learning(), 'h', { name: 'Languages', frequency: 'weekly', subtasks: named('Spanish') })
    expect(city.houses[0].tasks[1].subtasks).toMatchObject([{ name: 'Spanish', doneIn: null }])
  })

  it('are limited to 8 per task', () => {
    const subtasks = named(...'123456789')
    expect(() => addTask(learning(), 'h', { name: 'x', frequency: 'daily', subtasks })).toThrow('up to 8 subtasks')
  })

  it('finish the task when all are done, and are all changed with it', () => {
    let city = learning()
    const { id, subtasks } = first(city)
    city = setSubtaskDone(city, 'h', id, subtasks[0].id, true, now)
    expect(isDone(first(city), now)).toBe(false)
    expect(progress(first(city), now)).toBe(0.5)
    city = setSubtaskDone(city, 'h', id, subtasks[1].id, true, now)
    expect(isDone(first(city), now)).toBe(true)
    expect(isDone(first(city), new Date(2026, 11, 24))).toBe(false)
    city = setTaskDone(city, 'h', id, false, now)
    expect(first(city).subtasks.map((s) => s.doneIn)).toEqual([null, null])
    expect(isDone(first(setTaskDone(city, 'h', id, true, now)), now)).toBe(true)
  })

  it('keep their done state when the task is edited, unless the frequency changes', () => {
    let city = learning()
    const { id, subtasks } = first(city)
    city = setSubtaskDone(city, 'h', id, subtasks[0].id, true, now)
    const input = { name: 'Study', subtasks: [{ id: subtasks[0].id, name: 'Algebra' }, ...named('Physics')] }
    expect(first(editTask(city, 'h', id, { ...input, frequency: 'daily' })).subtasks).toMatchObject([
      { id: subtasks[0].id, name: 'Algebra', doneIn: '2026-12-23' },
      { name: 'Physics', doneIn: null },
    ])
    expect(first(editTask(city, 'h', id, { ...input, frequency: 'weekly' })).subtasks[0].doneIn).toBeNull()
  })
})

it('creates different IDs', () => {
  expect(new Set(Array.from({ length: 100 }, createId)).size).toBe(100)
})
