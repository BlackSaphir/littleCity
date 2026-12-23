import type { Frequency, Task } from './model'

/** Local calendar date as YYYY-MM-DD. */
function dateKey(date: Date): string {
  const pad = (n: number, length: number) => String(n).padStart(length, '0')
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`
}

/** The start date of the current period: today, or this week's Monday. */
export function periodKey(frequency: Frequency, now: Date): string {
  if (frequency === 'daily') return dateKey(now)
  const daysSinceMonday = (now.getDay() + 6) % 7
  // Calendar arithmetic, so days of 23 or 25 hours do not matter.
  return dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysSinceMonday))
}

export function isDone(task: Task, now: Date): boolean {
  return task.doneIn === periodKey(task.frequency, now)
}

export function nextMidnight(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
}
