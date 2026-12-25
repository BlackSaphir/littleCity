import { periodKey } from './periods'

export type Frequency = 'daily' | 'weekly'

export interface Subtask {
  id: string
  name: string
  /** As in a task; the frequency is the one of the task. */
  doneIn: string | null
}

export interface Task {
  id: string
  name: string
  frequency: Frequency
  /**
   * Start date of the period in which the task was finished, e.g. '2026-12-21'.
   * Always null for a task with subtasks, which is done when all of them are.
   */
  doneIn: string | null
  subtasks: Subtask[]
}

export interface House {
  id: string
  name: string
  style: number
  themeId: string | null
  tasks: Task[]
}

export interface Theme {
  id: string
  name: string
  color: string
}

export interface City {
  version: 1
  houses: House[]
  themes: Theme[]
}

export const MAX_HOUSES = 10
export const MAX_THEMES = 6
export const MAX_TASKS = 8
export const MAX_SUBTASKS = 8

export const MAX_NAME = 40

/** Where houses without a theme live. */
export const UNASSIGNED_NAME = 'Unassigned'
export const UNASSIGNED_COLOR = '#8d93a5'

/** Bright enough to stand out as a line on the dark district labels. */
export const THEME_COLORS = [
  { name: 'Blue', value: '#5b8dd9' },
  { name: 'Orange', value: '#d98a4b' },
  { name: 'Green', value: '#4fae7b' },
  { name: 'Red', value: '#d9605b' },
  { name: 'Purple', value: '#9a74d4' },
  { name: 'Yellow', value: '#d9b84b' },
  { name: 'Teal', value: '#45aab0' },
  { name: 'Pink', value: '#d978ab' },
] as const

/** A change that is not allowed. The message is written for the user. */
export class ChangeError extends Error {}

export function startCity(): City {
  return {
    version: 1,
    themes: [
      { id: 'work', name: 'Work', color: '#5b8dd9' },
      { id: 'free', name: 'Free time', color: '#d98a4b' },
      { id: 'health', name: 'Health', color: '#4fae7b' },
    ],
    houses: [],
  }
}

/** A new city holds nothing that could be lost. */
export function isNewCity(city: City): boolean {
  return JSON.stringify(city) === JSON.stringify(startCity())
}

/** Does not use crypto.randomUUID, which browsers only offer on HTTPS and localhost. */
export function createId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function cleanName(raw: string): string {
  // Counted in characters, so an emoji at the limit is not cut in half.
  const name = Array.from(raw.trim()).slice(0, MAX_NAME).join('').trim()
  if (!name) throw new ChangeError('Please enter a name.')
  return name
}

export interface NewHouse {
  name: string
  style: number
  themeId: string | null
  /** Frequency of the first task, which is named after the house. */
  frequency: Frequency
  subtasks?: SubtaskInput[]
}

/** All changes return a new city and leave the given one as it is. */
export function addHouse(city: City, input: NewHouse, id = createId()): City {
  if (city.houses.length >= MAX_HOUSES) {
    throw new ChangeError(`Your city is full. It has room for ${MAX_HOUSES} houses.`)
  }
  const name = cleanName(input.name)
  const { style, themeId } = input
  checkTheme(city, themeId)
  const house: House = { id, name, style, themeId, tasks: [createTask(input)] }
  return { ...city, houses: [...city.houses, house] }
}

function checkTheme(city: City, themeId: string | null): void {
  if (themeId !== null && !city.themes.some((t) => t.id === themeId)) throw new ChangeError('This theme no longer exists.')
}

function changeHouse(city: City, houseId: string, change: (house: House) => House): City {
  if (!city.houses.some((h) => h.id === houseId)) throw new ChangeError('This house no longer exists.')
  return { ...city, houses: city.houses.map((h) => (h.id === houseId ? change(h) : h)) }
}

export interface HouseChanges {
  name?: string
  style?: number
  /** null moves the house to Unassigned. */
  themeId?: string | null
}

export function editHouse(city: City, houseId: string, changes: HouseChanges): City {
  if (changes.themeId !== undefined) checkTheme(city, changes.themeId)
  return changeHouse(city, houseId, (house) => ({
    ...house,
    style: changes.style ?? house.style,
    themeId: changes.themeId === undefined ? house.themeId : changes.themeId,
    name: changes.name === undefined ? house.name : cleanName(changes.name),
  }))
}

export function deleteHouse(city: City, houseId: string): City {
  return { ...city, houses: city.houses.filter((h) => h.id !== houseId) }
}

export interface TaskInput {
  name: string
  frequency: Frequency
  /** The complete list. Without it, the task keeps the subtasks it has. */
  subtasks?: SubtaskInput[]
}

export interface SubtaskInput {
  /** null for a new subtask. */
  id: string | null
  /** An empty name leaves the subtask out. */
  name: string
}

function createTask({ name, frequency, subtasks = [] }: TaskInput): Task {
  return { id: createId(), name: cleanName(name), frequency, doneIn: null, subtasks: mergeSubtasks([], subtasks) }
}

/** Subtasks that were there before keep their done state. */
function mergeSubtasks(before: Subtask[], inputs: SubtaskInput[]): Subtask[] {
  const named = inputs.filter((input) => input.name.trim() !== '')
  if (named.length > MAX_SUBTASKS) throw new ChangeError(`A task can have up to ${MAX_SUBTASKS} subtasks.`)
  return named.map((input) => {
    const old = before.find((s) => s.id === input.id)
    return { id: old?.id ?? createId(), name: cleanName(input.name), doneIn: old?.doneIn ?? null }
  })
}

export function addTask(city: City, houseId: string, input: TaskInput): City {
  return changeHouse(city, houseId, (house) => {
    if (house.tasks.length >= MAX_TASKS) throw new ChangeError(`A house can have up to ${MAX_TASKS} tasks.`)
    return { ...house, tasks: [...house.tasks, createTask(input)] }
  })
}

export function editTask(city: City, houseId: string, taskId: string, input: TaskInput): City {
  return changeHouse(city, houseId, (house) => {
    if (!house.tasks.some((t) => t.id === taskId)) throw new ChangeError('This task no longer exists.')
    const name = cleanName(input.name)
    return {
      ...house,
      tasks: house.tasks.map((task) => {
        if (task.id !== taskId) return task
        const { frequency } = input
        const subtasks = input.subtasks ? mergeSubtasks(task.subtasks, input.subtasks) : task.subtasks
        // A finished day says nothing about the week, and the other way round.
        if (frequency !== task.frequency) {
          return { ...task, name, frequency, doneIn: null, subtasks: subtasks.map((s) => ({ ...s, doneIn: null })) }
        }
        return { ...task, name, doneIn: subtasks.length > 0 ? null : task.doneIn, subtasks }
      }),
    }
  })
}

/** For a task with subtasks, this changes all of them. */
export function setTaskDone(city: City, houseId: string, taskId: string, done: boolean, now: Date): City {
  return changeHouse(city, houseId, (house) => ({
    ...house,
    tasks: house.tasks.map((task) => {
      if (task.id !== taskId) return task
      const doneIn = done ? periodKey(task.frequency, now) : null
      if (task.subtasks.length === 0) return { ...task, doneIn }
      return { ...task, subtasks: task.subtasks.map((s) => ({ ...s, doneIn })) }
    }),
  }))
}

export function setSubtaskDone(city: City, houseId: string, taskId: string, subtaskId: string, done: boolean, now: Date): City {
  return changeHouse(city, houseId, (house) => ({
    ...house,
    tasks: house.tasks.map((task) => {
      if (task.id !== taskId) return task
      const doneIn = done ? periodKey(task.frequency, now) : null
      return { ...task, subtasks: task.subtasks.map((s) => (s.id === subtaskId ? { ...s, doneIn } : s)) }
    }),
  }))
}

export function deleteTask(city: City, houseId: string, taskId: string): City {
  return changeHouse(city, houseId, (house) => {
    const tasks = house.tasks.filter((t) => t.id !== taskId)
    if (tasks.length === 0) throw new ChangeError('A house needs at least one task.')
    return { ...house, tasks }
  })
}

export interface ThemeInput {
  name: string
  color: string
}

function cleanThemeName(city: City, raw: string, ownId?: string): string {
  const name = cleanName(raw)
  const same = (other: string) => other.toLowerCase() === name.toLowerCase()
  if (same(UNASSIGNED_NAME) || city.themes.some((t) => t.id !== ownId && same(t.name))) {
    throw new ChangeError(`There is already a district called "${name}".`)
  }
  return name
}

export function addTheme(city: City, input: ThemeInput, id = createId()): City {
  if (city.themes.length >= MAX_THEMES) throw new ChangeError(`A city can have up to ${MAX_THEMES} themes.`)
  return { ...city, themes: [...city.themes, { id, name: cleanThemeName(city, input.name), color: input.color }] }
}

export function editTheme(city: City, themeId: string, input: ThemeInput): City {
  checkTheme(city, themeId)
  const name = cleanThemeName(city, input.name, themeId)
  return { ...city, themes: city.themes.map((t) => (t.id === themeId ? { ...t, name, color: input.color } : t)) }
}

/** The theme's houses keep their tasks and move to Unassigned. */
export function deleteTheme(city: City, themeId: string): City {
  return {
    ...city,
    themes: city.themes.filter((t) => t.id !== themeId),
    houses: city.houses.map((h) => (h.themeId === themeId ? { ...h, themeId: null } : h)),
  }
}
