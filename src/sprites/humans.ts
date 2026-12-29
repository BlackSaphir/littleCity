import type { Direction } from '../walkers'
import type { World } from '../worlds'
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

/** Heads and jackets of the neon city. v visor, g light on the jacket, m metal arm. */
const MOHAWK = {
  front: ['...hhh..', '...hhhh.', '..shss..', '..svvvv.', '..ssss..', '..cggc..', '.dccccm.', '.dcgccm.', '.sccccm.', '..pppp..'],
  back: ['...hh...', '...hh...', '..shhs..', '..shhs..', '..ssss..', '..cccc..', '.dcggcm.', '.dcggcm.', '.sccccm.', '..pppp..'],
}
const HOOD = {
  front: ['..cccc..', '.cccccc.', '.ccssss.', '.ccvvvv.', '..csss..', '..cccc..', '.dcgccd.', '.dcgccd.', '.mccccm.', '..pppp..'],
  back: ['..cccc..', '.cccccc.', '.cccccc.', '.cccccc.', '..cccc..', '..cccc..', '.dcccgd.', '.dccgcd.', '.mccccm.', '..pppp..'],
}
const BOB = {
  front: ['..hhhh..', '.hhhhhh.', '.hhssss.', '.hhsvsv.', '.hhsss..', '..cgcc..', '.mcgccd.', '.mccgcd.', '.mccccs.', '..pppp..'],
  back: ['..hhhh..', '.hhhhhh.', '.hhhhhh.', '.hhhhhh.', '.hhhhh..', '..cccc..', '.mcggcd.', '.mccccd.', '.mccccs.', '..pppp..'],
}

type Palette = Record<string, Color>

const SHARED: Palette = { e: 0x2a2740, o: 0x33304d }
const TOWN_PEOPLE: readonly Palette[] = [
  { h: 0x5a3426, s: 0xf0bf98, c: 0xf2c14e, d: 0xcf9a35, p: 0x3f5f9e, q: 0x314a7d },
  { h: 0x24202e, s: 0x9a6243, c: 0xe8594f, d: 0xb9413d, p: 0xe6dfd0, q: 0xbfb6a6 },
  { h: 0xe0a44a, s: 0xf6d2b3, c: 0x58c4b4, d: 0x3b978c, p: 0x6a4a86, q: 0x523868 },
  { h: 0xb8b4c4, s: 0xe3a981, c: 0x8f6fc7, d: 0x7055a3, p: 0x4a4766, q: 0x393650 },
  { h: 0x3a2320, s: 0x74452f, c: 0xf4efe2, d: 0xcbc4b2, p: 0x3d8a5f, q: 0x2e6b49 },
  { h: 0xa8482f, s: 0xf6d2b3, c: 0x5b8dd9, d: 0x436cad, p: 0x8a5a3c, q: 0x6d452d },
]

interface Look {
  front: readonly string[]
  back: readonly string[]
  palette: Palette
}

const NEON_PEOPLE: readonly Look[] = [
  { ...MOHAWK, palette: { h: 0xff2e88, s: 0xe3a981, v: 0x25e6f2, c: 0xf5d90a, d: 0xc4a80c, g: 0x25e6f2, m: 0xc3cce0, p: 0x6a72a0, q: 0x525a84 } },
  { ...HOOD, palette: { s: 0x9a6243, v: 0xff4338, c: 0x7480b8, d: 0x5a659a, g: 0xff4338, m: 0xc3cce0, p: 0xa04a70, q: 0x7d3a58 } },
  { ...BOB, palette: { h: 0x25d6e6, s: 0xf6d2b3, v: 0xb03cff, c: 0xd92c86, d: 0xa82068, g: 0xf2fbff, m: 0xaab4cc, p: 0x6a72a0, q: 0x525a84 } },
  { ...MOHAWK, palette: { h: 0x7dff5a, s: 0x74452f, v: 0xff2e88, c: 0x7a3fd0, d: 0x5f2fa6, g: 0x7dff5a, m: 0xd9a441, p: 0x59607c, q: 0x454b66 } },
  { ...HOOD, palette: { s: 0xf0bf98, v: 0x25e6f2, c: 0xd8dfef, d: 0xaeb7cf, g: 0x18bccb, m: 0x7f88a6, p: 0x5f68a0, q: 0x4a5282 } },
  { ...BOB, palette: { h: 0xf2f0ff, s: 0x9a6243, v: 0x25e6f2, c: 0xe0523a, d: 0xb03c2c, g: 0xffe13d, m: 0xc3cce0, p: 0x7a5fc0, q: 0x604a9a } },
]

/** Everybody who can be met in each world. */
export const HUMAN_LOOKS: Record<World, readonly Look[]> = {
  town: TOWN_PEOPLE.map((palette) => ({ front: FRONT, back: BACK, palette })),
  neon: NEON_PEOPLE,
}

/** One sheet per variant: a row for each direction, a column for each step of the walk cycle. */
export function drawHumanSheet(variant: number, world: World = 'town'): PixelBuffer {
  const look = HUMAN_LOOKS[world][variant]
  const palette = { ...SHARED, ...look.palette }
  const sheet = createBuffer(HUMAN_W * LEGS.length, HUMAN_H * HUMAN_DIRECTIONS.length)

  HUMAN_DIRECTIONS.forEach((direction, row) => {
    const body = direction[0] === '+' ? look.front : look.back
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
