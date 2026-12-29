import { type Color, type PixelBuffer, addOutline, createBuffer, mix, setPixel } from './buffer'

/** What stands in the neon city instead of trees: palms and firs of light, street lamps, vending machines and crates. */
const PALM = [
  '................',
  '...ppp....ppp...',
  '..pPPPp..pPPPp..',
  '.pP..pPppPp..Pp.',
  '.p..ppPPPPpp..p.',
  '..pPPPpPPpPPPp..',
  '.pPpp.pmMp.ppPp.',
  '.Pp...cmM...pPp.',
  '.p....cmM....pp.',
  '......cmM.....p.',
  '......cmM.......',
  '......cmM.......',
  '......cmM.......',
  '......cmM.......',
  '......cmM.......',
  '......cmM.......',
  '......cmM.......',
  '......cmM.......',
  '.....bbbbb......',
  '....bbbbbbb.....',
]
const LAMP = [
  '................',
  '.......mmmmm....',
  '......mm..www...',
  '......m..wwwww..',
  '......m.........',
  '......m.........',
  '......m.........',
  '......mppp......',
  '......mpwp......',
  '......mppp......',
  '......mpwp......',
  '......mppp......',
  '......m.........',
  '......m.........',
  '......m.........',
  '......M.........',
  '......M.........',
  '......M.........',
  '.....bbb........',
  '.....bbb........',
]
const FIR = [
  '................',
  '.......w........',
  '......ccc.......',
  '.......w........',
  '.....ccccc......',
  '......CwC.......',
  '................',
  '....ccccccc.....',
  '.....CCwCC......',
  '................',
  '...ccccccccc....',
  '....CCCwCCC.....',
  '................',
  '..ccccccccccc...',
  '...CCCCwCCCC....',
  '......MwM.......',
  '......MwM.......',
  '.....bbbbb......',
  '....bbbbbbb.....',
]

const METAL: Record<string, Color> = { m: 0x7f88a6, M: 0x454b68, b: 0x3b4060, w: 0xf2fbff }
/** Light of the vending machine's window; rows from top to bottom. */
const GOODS = ['wwwww', '.....', '.pgp.', '.....', '.gwg.', '.....', '.pgp.', '.....']

/** A box seen like the houses. `x` is its left edge, `bottom` the lowest row of its front corner. */
function drawIsoBox(
  b: PixelBuffer,
  x: number,
  bottom: number,
  [width, depth, height]: readonly [number, number, number],
  color: Color,
  face: (column: number, row: number) => Color = () => color,
): void {
  const total = width + depth
  const lowest = (column: number) => bottom - (column < width ? (width - 1 - column) >> 1 : (column - width) >> 1)
  const back = lowest(0) - height
  for (let column = 0; column < total; column++) {
    const front = lowest(column) - height
    const edge = back - (column < depth ? column >> 1 : (depth - 1 - (column - depth)) >> 1)
    for (let y = edge; y <= front; y++) setPixel(b, x + column, y, mix(color, 0xffffff, 0.3))
    for (let row = 0; row < height; row++) {
      setPixel(b, x + column, front + 1 + row, column < width ? face(column, row) : mix(color, 0x1f1d47, 0.4))
    }
  }
}

function drawVending(b: PixelBuffer, bottom: number): void {
  const colors: Record<string, Color> = { '.': 0x182a48, w: 0xf2fbff, p: 0xff5aa5, g: 0x7dff9b }
  drawIsoBox(b, 2, bottom, [7, 4, 13], 0xc23a5a, (column, row) => {
    const key = GOODS[row - 1]?.[column - 1]
    return key ? colors[key] : 0xc23a5a
  })
}

function drawCrates(b: PixelBuffer, bottom: number): void {
  const crate = (color: Color, light: Color) => (column: number, row: number) => (row === 1 ? light : column === 3 ? mix(color, 0x0c0b18, 0.3) : color)
  drawIsoBox(b, 1, bottom, [7, 7, 6], 0x4f5a80, crate(0x4f5a80, 0x25e6f2))
  drawIsoBox(b, 4, bottom - 8, [5, 4, 4], 0xb8742f, crate(0xb8742f, 0xffc27a))
}

const picture = (rows: readonly string[], palette: Record<string, Color>) => (b: PixelBuffer, bottom: number) =>
  rows.forEach((row, y) => {
    ;[...row].forEach((key, x) => {
      if (key !== '.') setPixel(b, x, bottom + 1 - rows.length + y, palette[key])
    })
  })

const PROPS: readonly ((b: PixelBuffer, bottom: number) => void)[] = [
  picture(PALM, { ...METAL, p: 0xd92c86, P: 0xff70b8, c: 0x25e6f2 }),
  picture(LAMP, { ...METAL, w: 0xc9fbff, p: 0x25b9d2 }),
  picture(FIR, { ...METAL, c: 0x25e6f2, C: 0x1690b0 }),
  drawCrates,
  drawVending,
]
export const PROP_VARIANTS = PROPS.length

/** The foot stands 3 pixels above the bottom edge, like a tree's trunk. */
export function drawProp(variant: number, width: number, height: number): PixelBuffer {
  const b = createBuffer(width, height)
  PROPS[variant](b, height - 3)
  addOutline(b, 0x0c0b18)
  return b
}
