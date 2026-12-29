import type { World } from '../worlds'
import {
  type Color,
  type PixelBuffer,
  type XY,
  createBuffer,
  darkenEdge,
  fillPolygon,
  mix,
  polygonPixels,
  setPixel,
  traceOutline,
} from './buffer'
import {
  type Box,
  HOUSE_H,
  HOUSE_W,
  INK,
  type Style,
  at,
  drawBox,
  drawDoor,
  drawFlatRoof,
  drawTop,
  drawWalls,
  onWall,
  panes,
  shade,
} from './house-parts'
import { NEON_HOUSES } from './neon-houses'

export { HOUSE_ANCHOR, HOUSE_H, HOUSE_W } from './house-parts'

export const WINDOWS_PER_HOUSE = 8

interface Glass {
  dark: Color
  darkShine: Color
  light: Color
  lightShine: Color
}

const GLASS: Record<World, Glass> = {
  town: { dark: 0x2c3557, darkShine: 0x465483, light: 0xffd75e, lightShine: 0xfff4c2 },
  neon: { dark: 0x0f1322, darkShine: 0x2b3a5e, light: 0xffe13d, lightShine: 0xfffbd0 },
}

export interface HouseSprite {
  image: PixelBuffer
  /** Click shape in sprite pixels. */
  outline: XY[]
  /** Pixels of each window's glass. */
  windows: XY[][]
}

const TOWN_HOUSES: readonly Style[] = [
  {
    name: 'Cottage',
    frame: 0xfff3d6,
    draw(b) {
      const body: Box = { u0: 3, v0: 4, u1: 29, v1: 28, h0: 0, h1: 24 }
      const roof = 0xc8553d
      const wall = 0xead7b0
      drawWalls(b, body, wall)
      const middle = 16
      const top = body.h1 + 11
      // The back slope is too steep to be seen: gable, then front slope with a small overhang.
      const [u0, u1] = [body.u0 - 2, body.u1 + 2]
      fillPolygon(b, [at(29, 28, 24), at(29, 4, 24), at(29, middle, top)], shade(wall))
      const slope = (from: number, to: number, color: Color) => {
        const v = (t: number) => 30 + (middle - 30) * t
        const h = (t: number) => 22 + (top + 1 - 22) * t
        fillPolygon(b, [at(u0, v(from), h(from)), at(u1, v(from), h(from)), at(u1, v(to), h(to)), at(u0, v(to), h(to))], color)
      }
      slope(0, 1, roof)
      for (const t of [0.22, 0.48, 0.74]) slope(t, t + 0.07, mix(roof, INK, 0.25))
      slope(0.94, 1, mix(roof, 0xffffff, 0.3))
      drawBox(b, { u0: 7, v0: 17, u1: 12, v1: 22, h0: 30, h1: 43 }, 0x9c5a4a, 0x4a3038)
      drawDoor(b, body, 'left', 11, 0x4d7a63)
      return [
        ...panes(body, 'left', [3, 19], [5, 14], 4, 5),
        ...panes(body, 'right', [4, 15], [5, 14], 5, 5),
      ]
    },
  },
  {
    name: 'Townhouse',
    frame: 0xf0d9c0,
    draw(b) {
      const body: Box = { u0: 5, v0: 5, u1: 27, v1: 27, h0: 0, h1: 42 }
      const brick = 0xa8483f
      drawWalls(b, body, brick)
      for (let h = 4; h < 42; h += 4) {
        fillPolygon(b, onWall(body, 'left', 0, h, 22, 1), mix(brick, INK, 0.14))
        fillPolygon(b, onWall(body, 'right', 0, h, 22, 1), mix(shade(brick), INK, 0.14))
      }
      drawFlatRoof(b, body, 0xd9b991, 0x5d5566)
      drawBox(b, { u0: 9, v0: 9, u1: 15, v1: 15, h0: 43, h1: 51 }, 0x8a8794, 0xb4b1bd)
      fillPolygon(b, onWall(body, 'left', 6, 12, 10, 2), 0xd9b991)
      drawDoor(b, body, 'left', 8, 0x2f4d73)
      return [
        ...panes(body, 'left', [4, 13], [17, 30], 5, 8),
        ...panes(body, 'right', [4, 13], [11, 28], 5, 8),
      ]
    },
  },
  {
    name: 'Shop',
    frame: 0xe9f2ea,
    draw(b) {
      const body: Box = { u0: 2, v0: 3, u1: 30, v1: 28, h0: 0, h1: 27 }
      const wall = 0x3f8f8b
      drawWalls(b, body, wall)
      drawFlatRoof(b, body, 0xe8e0cc, 0x6b7280)
      // Roof sign with a yellow star.
      const sign: Box = { u0: 8, v0: 22, u1: 25, v1: 24, h0: 30, h1: 40 }
      drawBox(b, sign, 0x7b3f6b, 0xa86595)
      fillPolygon(b, onWall(sign, 'left', 3, 4, 11, 3), 0xffcf5a)
      // Shop front below a striped awning.
      fillPolygon(b, onWall(body, 'left', 2, 2, 14, 8), 0x26404f)
      fillPolygon(b, onWall(body, 'left', 3, 3, 12, 3), 0xb77a4b)
      drawDoor(b, body, 'left', 19, 0xb77a4b)
      for (let i = 0; i < 7; i++) {
        const u = body.u0 + i * 4
        const color = i % 2 ? 0xf7efe0 : 0xe0604c
        fillPolygon(b, [at(u, 28, 15), at(u + 4, 28, 15), at(u + 4, 32, 11), at(u, 32, 11)], color)
        fillPolygon(b, [at(u, 32, 11), at(u + 4, 32, 11), at(u + 4, 32, 9), at(u, 32, 9)], mix(color, INK, 0.2))
      }
      return [
        ...panes(body, 'left', [3, 9, 15, 21], [18], 4, 6),
        ...panes(body, 'right', [4, 15], [6, 17], 6, 6),
      ]
    },
  },
  {
    name: 'Tower',
    frame: 0xb9c7de,
    draw(b) {
      const body: Box = { u0: 7, v0: 7, u1: 25, v1: 25, h0: 0, h1: 56 }
      const wall = 0x7385b5
      drawBox(b, { u0: 4, v0: 4, u1: 28, v1: 28, h0: 0, h1: 4 }, 0x9a9fb0, 0xbcc1cf)
      drawWalls(b, body, wall)
      drawFlatRoof(b, body, 0xc5cede, 0x4c5675)
      drawBox(b, { u0: 11, v0: 11, u1: 19, v1: 19, h0: 57, h1: 63 }, 0x9aa6c4, 0xd3daea)
      const [x, y] = at(14, 14, 63)
      for (let i = 0; i < 9; i++) setPixel(b, x, Math.floor(y) - i, 0xd3daea)
      setPixel(b, x, Math.floor(y) - 9, 0xff5d5d)
      drawDoor(b, body, 'left', 6, 0x2f3b5e)
      return [
        ...panes(body, 'left', [3], [15, 25, 35, 45], 12, 5),
        ...panes(body, 'right', [3], [15, 25, 35, 45], 12, 5),
      ]
    },
  },
  {
    name: 'Villa',
    frame: 0x6b5a4c,
    draw(b) {
      const main: Box = { u0: 2, v0: 2, u1: 30, v1: 18, h0: 0, h1: 30 }
      const annex: Box = { u0: 2, v0: 18, u1: 19, v1: 30, h0: 0, h1: 14 }
      const wall = 0xf1ece2
      drawWalls(b, main, wall)
      fillPolygon(b, onWall(main, 'left', 0, 25, 28, 5), 0xb98555)
      fillPolygon(b, onWall(main, 'right', 0, 25, 16, 5), shade(0xb98555))
      drawFlatRoof(b, main, 0x55606e, 0x7d8a99)
      // Solar panels.
      for (const u of [6, 14, 22]) {
        fillPolygon(b, [at(u, 5, 34), at(u + 6, 5, 34), at(u + 6, 14, 33), at(u, 14, 33)], 0x2b4a86)
        fillPolygon(b, [at(u, 5, 34), at(u + 6, 5, 34), at(u + 6, 6, 34), at(u, 6, 34)], 0x6f9be0)
      }
      drawWalls(b, annex, wall)
      drawTop(b, annex, 0xc79a6b)
      // Hedge along the terrace edge.
      drawBox(b, { u0: 2, v0: 27, u1: 19, v1: 30, h0: 14, h1: 17 }, 0x4f8a4c, 0x79b566)
      drawDoor(b, main, 'left', 20, 0xb98555)
      return [
        ...panes(main, 'left', [3, 11, 20], [18], 5, 6),
        ...panes(main, 'right', [4], [5, 17], 8, 6),
        ...panes(annex, 'left', [3, 10], [4], 4, 6),
        ...panes(annex, 'right', [3], [4], 6, 6),
      ]
    },
  },
]

/** With at most 8 tasks, every finished task lights at least one more window. */
export function litWindows(done: number, total: number, progress = done): number {
  const finished = Math.ceil((WINDOWS_PER_HOUSE * done) / total)
  // Rounded down, so the last window waits for the last task. The small number evens out sums of fractions.
  const started = Math.floor((WINDOWS_PER_HOUSE * progress) / total + 1e-9)
  return Math.max(finished, started)
}

/** Every world has the same number of styles, so a city keeps its houses when it is imported into the other one. */
export const HOUSE_STYLES: Record<World, readonly Style[]> = { town: TOWN_HOUSES, neon: NEON_HOUSES }

/** `lit` is the number of windows with light, from 0 to 8. */
export function drawHouse(style: number, lit = 0, world: World = 'town'): HouseSprite {
  const { draw, frame } = HOUSE_STYLES[world][style] ?? HOUSE_STYLES[world][0]
  const { dark, darkShine, light, lightShine } = GLASS[world]
  const image = createBuffer(HOUSE_W, HOUSE_H)
  const found = draw(image)
  darkenEdge(image, INK, 0.45)

  const windows = found.map(({ shape, frame: frameShape }, i) => {
    const [color, shine] = i < lit ? [light, lightShine] : [dark, darkShine]
    fillPolygon(image, frameShape, frame)
    const glass = polygonPixels(shape)
    const top = new Map<number, number>()
    for (const [x, y] of glass) top.set(x, Math.min(y, top.get(x) ?? y))
    for (const [x, y] of glass) setPixel(image, x, y, y === top.get(x) ? shine : color)
    return glass
  })

  return { image, outline: traceOutline(image), windows }
}
