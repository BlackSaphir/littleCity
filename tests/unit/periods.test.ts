import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Frequency, addHouse, setTaskDone, startCity } from '../../src/model'
import { isDone, nextMidnight, periodKey } from '../../src/periods'

const originalZone = process.env.TZ
beforeAll(() => {
  process.env.TZ = 'Europe/Berlin'
  // Proves that the time zone is really in use: +1 in winter, +2 in summer.
  expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(-60)
  expect(new Date(2026, 6, 1).getTimezoneOffset()).toBe(-120)
})
afterAll(() => {
  if (originalZone === undefined) delete process.env.TZ
  else process.env.TZ = originalZone
})

const at = (text: string) => new Date(text) // Without a zone, this is local time.
const task = (frequency: Frequency, doneIn: string | null) => ({ id: 't', name: 'Task', frequency, doneIn, subtasks: [] })
const HOUR = 3_600_000

describe('periods', () => {
  it('change at midnight for daily tasks', () => {
    expect(periodKey('daily', at('2026-12-23T23:59:59.999'))).toBe('2026-12-23')
    expect(periodKey('daily', at('2026-12-24T00:00:00'))).toBe('2026-12-24')
  })

  it('change between Sunday and Monday for weekly tasks', () => {
    expect(periodKey('weekly', at('2026-12-21T00:00:00'))).toBe('2026-12-21')
    expect(periodKey('weekly', at('2026-12-27T23:59:59.999'))).toBe('2026-12-21')
    expect(periodKey('weekly', at('2026-12-28T00:00:00'))).toBe('2026-12-28')
  })

  it('handle the change of year', () => {
    expect(periodKey('daily', at('2027-01-01T00:00:00'))).toBe('2027-01-01')
    expect(periodKey('weekly', at('2027-01-01T12:00:00'))).toBe('2026-12-28')
    expect(nextMidnight(at('2026-12-31T18:00:00'))).toEqual(at('2027-01-01T00:00:00'))
  })

  it.each([
    ['spring', '2026-03-29', '2026-03-23', '2026-03-30', 23],
    ['autumn', '2026-10-25', '2026-10-19', '2026-10-26', 25],
  ])('handle the clock change in %s', (_, sunday, monday, nextMonday, hours) => {
    for (const time of ['00:00', '01:30', '03:30', '23:59']) {
      const now = at(`${sunday}T${time}:00`)
      expect(periodKey('daily', now)).toBe(sunday)
      expect(periodKey('weekly', now)).toBe(monday)
      expect(nextMidnight(now)).toEqual(at(`${nextMonday}T00:00:00`))
    }
    expect(periodKey('weekly', at(`${nextMonday}T00:00:00`))).toBe(nextMonday)
    const start = at(`${sunday}T00:00:00`)
    expect(nextMidnight(start).getTime() - start.getTime()).toBe(hours * HOUR)
  })
})

describe('done', () => {
  it('lasts only for the current period, however long the site was closed', () => {
    expect(isDone(task('daily', '2026-12-23'), at('2026-12-23T23:59:00'))).toBe(true)
    expect(isDone(task('daily', '2026-12-23'), at('2026-12-24T00:00:00'))).toBe(false)
    expect(isDone(task('weekly', '2026-12-21'), at('2026-12-27T23:59:00'))).toBe(true)
    expect(isDone(task('weekly', '2026-12-21'), at('2027-02-10T12:00:00'))).toBe(false)
    expect(isDone(task('daily', null), at('2026-12-23T12:00:00'))).toBe(false)
  })

  it('can be set and taken back', () => {
    const now = at('2026-12-23T12:00:00')
    const city = addHouse(startCity(), { name: 'Gym', style: 0, themeId: null, frequency: 'weekly' }, 'gym')
    const id = city.houses[0].tasks[0].id
    const done = setTaskDone(city, 'gym', id, true, now)
    expect(done.houses[0].tasks[0].doneIn).toBe('2026-12-21')
    expect(setTaskDone(done, 'gym', id, false, now).houses[0].tasks[0].doneIn).toBeNull()
  })
})
