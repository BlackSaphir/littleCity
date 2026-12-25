import type { City, Frequency, House } from '../src/model'

/** A small city for tests. */
export function sampleCity(): City {
  const house = (
    id: string,
    name: string,
    style: number,
    themeId: string,
    tasks: [string, Frequency][],
  ): House => ({
    id,
    name,
    style,
    themeId,
    tasks: tasks.map(([taskName, frequency], i) => ({
      id: `${id}-${i + 1}`,
      name: taskName,
      frequency,
      doneIn: null,
      subtasks: [],
    })),
  })

  return {
    version: 1,
    themes: [
      { id: 'work', name: 'Work', color: '#5b8dd9' },
      { id: 'free', name: 'Free time', color: '#d98a4b' },
      { id: 'health', name: 'Health', color: '#4fae7b' },
    ],
    houses: [
      house('inbox', 'Inbox zero', 3, 'work', [['Inbox zero', 'daily']]),
      house('planning', 'Planning', 1, 'work', [
        ['Plan the day', 'daily'],
        ['Weekly review', 'weekly'],
      ]),
      house('learning', 'Learning', 4, 'work', [['Read one article', 'daily']]),
      house('friends', 'Meet friends', 0, 'free', [['Meet friends', 'weekly']]),
      house('guitar', 'Guitar', 2, 'free', [
        ['Scales', 'daily'],
        ['New song', 'weekly'],
      ]),
      house('gym', 'Gym', 2, 'health', [
        ['Legs', 'weekly'],
        ['Back', 'weekly'],
        ['Cardio', 'daily'],
      ]),
      house('cooking', 'Cooking', 0, 'health', [['Cook something fresh', 'daily']]),
    ],
  }
}
