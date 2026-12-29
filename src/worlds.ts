/** The two cities. Each has its own houses, tasks and themes, and its own look. */
export type World = 'town' | 'neon'

export const WORLDS: readonly { id: World; name: string }[] = [
  { id: 'town', name: 'Green town' },
  { id: 'neon', name: 'Neon city' },
]
