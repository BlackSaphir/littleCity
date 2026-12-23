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

type Palette = Record<string, Color>

export const BIRD_VARIANTS: readonly Palette[] = [
  { b: 0xf4efe2, w: 0xcfcad8, t: 0x8d89a6, e: 0x2a2740, k: 0xf2a541 },
  { b: 0x6fa3e0, w: 0x4a7cc0, t: 0x35598f, e: 0x2a2740, k: 0xf2c14e },
]

/** One sheet per variant: a column for each wing position; the first row flies to the right, the second to the left. */
export function drawBirdSheet(variant: number): PixelBuffer {
  return drawSideSheet(WINGS, BIRD_VARIANTS[variant])
}
