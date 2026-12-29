import type { World } from '../worlds'
import { type Color, type PixelBuffer, createBuffer, drawSideSheet, setPixel } from './buffer'

/** Size of one picture, including a dark outline of one pixel. */
export const DUCK_W = 11
export const DUCK_H = 8

const RIPPLE: Record<World, Color> = { town: 0x9fd0ea, neon: 0x7ff5e0 }

/** Columns of the sheet: two for swimming, one with the head under water. */
export const DABBLE_FRAME = 2

// h head, e eye, k beak, n neck, c breast, b body, w wing, t tail.
const SWIM = ['.....hhh.', '.....hehk', '.....nn..', 't.bbbbcc.', 'tbwwwbcc.', '.bbbbbb..']
const DABBLE = ['.........', '...t.....', '..ttb....', '..bbbb...', '..bwwb...', '..bbbbb..']
const RIPPLES = ['..rrr..rr..', '.rr..rrr.r.', '.r.rrrrr.r.']

const DUCKS: readonly Record<string, Color>[] = [
  { h: 0x2f8a5b, e: 0x191930, k: 0xf2c14e, n: 0xf4efe2, c: 0x8a5238, b: 0xd9d5dc, w: 0xaaa6b8, t: 0x4a4766 },
  { h: 0xa87a4e, e: 0x191930, k: 0xf2a541, n: 0xa87a4e, c: 0xc09462, b: 0xb98a5a, w: 0x8a6040, t: 0x6d4a32 },
  { h: 0xffdf4f, e: 0x191930, k: 0xf07f3c, n: 0xfff0a0, c: 0xffcb35, b: 0xffdf4f, w: 0xf2ae2b, t: 0xd98f22 },
]

/** The golden duck is the same everywhere. */
export const DUCK_LOOKS: Record<World, readonly Record<string, Color>[]> = {
  town: DUCKS,
  neon: [
    { h: 0xff2e88, e: 0x191930, k: 0x25e6f2, n: 0xf2fbff, c: 0x9a2fd0, b: 0xc3cce0, w: 0x7f88a6, t: 0xff2e88 },
    { h: 0x7f88a6, e: 0xff4338, k: 0xf07f3c, n: 0x7f88a6, c: 0x9aa3bf, b: 0x8d97b8, w: 0x25b9d2, t: 0x59607c },
    DUCKS[2],
  ],
}

/** One sheet per variant: the first row looks to the right, the second to the left. */
export function drawDuckSheet(variant: number, world: World = 'town'): PixelBuffer {
  const sheet = drawSideSheet([SWIM, SWIM, DABBLE], DUCK_LOOKS[world][variant])
  // Water moves along the lower edge, in place of the outline.
  for (const row of [0, 1]) {
    RIPPLES.forEach((line, column) => {
      ;[...line].forEach((key, x) => {
        if (key === 'r') setPixel(sheet, column * DUCK_W + (row === 0 ? x : DUCK_W - 1 - x), (row + 1) * DUCK_H - 1, RIPPLE[world])
      })
    })
  }
  return sheet
}

/** Size of one picture of the golden duck's sparkle. */
export const SPARKLE_SIZE = 5
/** It grows and shrinks again. */
const SPARKLE = [
  ['.....', '.....', '..w..', '.....', '.....'],
  ['.....', '..y..', '.ywy.', '..y..', '.....'],
  ['..y..', '..w..', 'ywwwy', '..w..', '..y..'],
  ['.....', '..y..', '.ywy.', '..y..', '.....'],
]
export const SPARKLE_FRAMES = SPARKLE.length

export function drawSparkleSheet(): PixelBuffer {
  const sheet = createBuffer(SPARKLE_SIZE * SPARKLE.length, SPARKLE_SIZE)
  SPARKLE.forEach((lines, column) => {
    lines.forEach((line, y) => {
      ;[...line].forEach((key, x) => {
        if (key !== '.') setPixel(sheet, column * SPARKLE_SIZE + x, y, key === 'w' ? 0xffffff : 0xfff3a8)
      })
    })
  })
  return sheet
}
