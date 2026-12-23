import type { Direction } from '../walkers'
import { type Color, type PixelBuffer, addOutline, createBuffer, setPixel } from './buffer'

/** Size of one picture, including a dark outline of one pixel. */
export const HUMAN_W = 10
export const HUMAN_H = 15

/** Rows of the sheet. */
export const HUMAN_DIRECTIONS: readonly Direction[] = ['+x', '+y', '-x', '-y']
/** Picture of the walk cycle with both feet together. */
export const STANDING_FRAME = 1

// h hair, s skin, e eye, c shirt, d sleeve, p and q the two legs, o shoes.
const FRONT = ['..hhhh..', '.hhhhhh.', '.hhssss.', '.hssese.', '..ssss..', '..cccc..', '.dccccd.', '.dccccd.', '.sccccs.', '..pppp..']
const BACK = ['..hhhh..', '.hhhhhh.', '.hhhhhh.', '.hhhhhs.', '..hhhh..', '..cccc..', '.dccccd.', '.dccccd.', '.sccccs.', '..pppp..']
const LEGS = [
  ['..pp.qq.', '.pp..qq.', '.oo..oo.'],
  ['..ppqq..', '..ppqq..', '..oooo..'],
  ['..qq.pp.', '.qq..pp.', '.oo..oo.'],
  ['..qqpp..', '..qqpp..', '..oooo..'],
]

type Palette = Record<string, Color>

const SHARED: Palette = { e: 0x2a2740, o: 0x33304d }
export const HUMAN_VARIANTS: readonly Palette[] = [
  { h: 0x5a3426, s: 0xf0bf98, c: 0xf2c14e, d: 0xcf9a35, p: 0x3f5f9e, q: 0x314a7d },
  { h: 0x24202e, s: 0x9a6243, c: 0xe8594f, d: 0xb9413d, p: 0xe6dfd0, q: 0xbfb6a6 },
  { h: 0xe0a44a, s: 0xf6d2b3, c: 0x58c4b4, d: 0x3b978c, p: 0x6a4a86, q: 0x523868 },
  { h: 0xb8b4c4, s: 0xe3a981, c: 0x8f6fc7, d: 0x7055a3, p: 0x4a4766, q: 0x393650 },
  { h: 0x3a2320, s: 0x74452f, c: 0xf4efe2, d: 0xcbc4b2, p: 0x3d8a5f, q: 0x2e6b49 },
  { h: 0xa8482f, s: 0xf6d2b3, c: 0x5b8dd9, d: 0x436cad, p: 0x8a5a3c, q: 0x6d452d },
]

/** One sheet per variant: a row for each direction, a column for each step of the walk cycle. */
export function drawHumanSheet(variant: number): PixelBuffer {
  const palette = { ...SHARED, ...HUMAN_VARIANTS[variant] }
  const sheet = createBuffer(HUMAN_W * LEGS.length, HUMAN_H * HUMAN_DIRECTIONS.length)

  HUMAN_DIRECTIONS.forEach((direction, row) => {
    const body = direction[0] === '+' ? FRONT : BACK
    // The pictures look to the right; these two directions lead to the left.
    const mirrored = direction === '+y' || direction === '-x'
    LEGS.forEach((legs, column) => {
      const left = column * HUMAN_W + 1
      const top = row * HUMAN_H + 1
      const lines = [...body, ...legs]
      lines.forEach((line, y) => {
        ;[...line].forEach((key, x) => {
          if (key !== '.') setPixel(sheet, left + (mirrored ? line.length - 1 - x : x), top + y, palette[key])
        })
      })
    })
  })

  addOutline(sheet)
  return sheet
}
