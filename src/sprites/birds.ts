import type { World } from '../worlds'
import { type Color, type PixelBuffer, drawSideSheet } from './buffer'

/** Size of one picture, including a dark outline of one pixel. */
export const BIRD_W = 11
export const BIRD_H = 10

// b body, w wing, t wing tip and tail, e eye, k beak.
const WINGS = [
  ['.tt......', '.twww....', '..wwww...', 't.wwwbb..', 'tbbbbbek.', '..bbbb...', '.........', '.........'],
  ['.........', '.........', '.........', 't..bbbb..', 'ttwwwbek.', '..wwbb...', '.........', '.........'],
  ['.........', '.........', '.........', 't..bbbb..', 'tbwwwbek.', '..wwww...', '.twww....', '.tt......'],
]

// Drones of the neon city. r rotor, m arm, b body, w stripe, e camera, l blinking light.
const DRONES = [
  ['.........', 'rrr...rrr', '.m.....m.', '.mbbbbbm.', '..bwwbbe.', '..bbbbb..', '...l.....', '.........'],
  ['.........', '.rr...rr.', '.m.....m.', '.mbbbbbm.', '..bwwbbe.', '..bbbbb..', '.........', '.........'],
  ['.........', '.rrr...rr', '.m.....m.', '.mbbbbbm.', '..bwwbbe.', '..bbbbb..', '...l.....', '.........'],
]

type Palette = Record<string, Color>

export const BIRD_VARIANTS = 2
const BIRDS: readonly Palette[] = [
  { b: 0xf4efe2, w: 0xcfcad8, t: 0x8d89a6, e: 0x2a2740, k: 0xf2a541 },
  { b: 0x6fa3e0, w: 0x4a7cc0, t: 0x35598f, e: 0x2a2740, k: 0xf2c14e },
]

const DRONE_PAINT: readonly Palette[] = [
  { r: 0xb9c4dd, m: 0x59607c, b: 0x7f88a6, w: 0xf5d90a, e: 0xff4338, l: 0xff4338 },
  { r: 0xb9c4dd, m: 0x59607c, b: 0x4b5380, w: 0xff2e88, e: 0x25e6f2, l: 0x25e6f2 },
]

/** One sheet per variant: a column for each wing position; the first row flies to the right, the second to the left. */
export function drawBirdSheet(variant: number, world: World = 'town'): PixelBuffer {
  return world === 'neon' ? drawSideSheet(DRONES, DRONE_PAINT[variant]) : drawSideSheet(WINGS, BIRDS[variant])
}
