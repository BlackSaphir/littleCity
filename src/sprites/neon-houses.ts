import { type Color, type PixelBuffer, fillPolygon, mix, setPixel } from './buffer'
import {
  type Box,
  INK,
  type Style,
  type Wall,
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

/** Signs are never yellow, which is kept for the windows of finished tasks. */
const PINK = 0xff2e88
const CYAN = 0x25e6f2
const RED = 0xff4338
const WHITE = 0xf2fbff
const SCREEN = 0x1a1030

/** A light on a wall. Unlike paint, it is as bright on the shaded side. */
function glow(b: PixelBuffer, box: Box, wall: Wall, along: number, bottom: number, width: number, height: number, color: Color): void {
  fillPolygon(b, onWall(box, wall, along, bottom, width, height), color)
}

/** Draws rows of text as lights, one art pixel per letter; the last row stands at `bottom`. */
function drawSign(
  b: PixelBuffer,
  box: Box,
  wall: Wall,
  along: number,
  bottom: number,
  rows: readonly string[],
  palette: Record<string, Color>,
): void {
  rows.forEach((row, y) => {
    ;[...row].forEach((key, x) => {
      if (key !== '.') glow(b, box, wall, along + x, bottom + rows.length - 1 - y, 1, 1, palette[key])
    })
  })
}

/** Ribs of a container, or fins of a tall wall. */
function drawRibs(b: PixelBuffer, box: Box, color: Color, step: number): void {
  const height = box.h1 - box.h0
  for (let t = step - 1; t < box.u1 - box.u0; t += step) fillPolygon(b, onWall(box, 'left', t, 0, 1, height), mix(color, INK, 0.25))
  for (let t = step - 1; t < box.v1 - box.v0; t += step) fillPolygon(b, onWall(box, 'right', t, 0, 1, height), mix(shade(color), INK, 0.25))
}

/** A line of light around the two visible walls. */
function drawBand(b: PixelBuffer, box: Box, height: number, color: Color): void {
  glow(b, box, 'left', 0, height, box.u1 - box.u0, 1, color)
  glow(b, box, 'right', 0, height, box.v1 - box.v0, 1, color)
}

function drawAntenna(b: PixelBuffer, u: number, v: number, h: number, length: number): void {
  const [x, y] = at(u, v, h)
  for (let i = 0; i < length; i++) setPixel(b, x, Math.floor(y) - i, 0x8d93ad)
  setPixel(b, x, Math.floor(y) - length, RED)
}

/** Cooling unit with a dark fan on top. */
function drawCooler(b: PixelBuffer, u: number, v: number, h: number): void {
  drawBox(b, { u0: u, v0: v, u1: u + 6, v1: v + 6, h0: h, h1: h + 4 }, 0x596079, 0x7c849e)
  fillPolygon(b, [at(u + 1.5, v + 1.5, h + 4), at(u + 4.5, v + 1.5, h + 4), at(u + 4.5, v + 4.5, h + 4), at(u + 1.5, v + 4.5, h + 4)], 0x23263a)
}

export const NEON_HOUSES: readonly Style[] = [
  {
    name: 'Capsules',
    frame: 0x9aa3b8,
    draw(b) {
      const low: Box = { u0: 2, v0: 3, u1: 30, v1: 29, h0: 0, h1: 14 }
      const high: Box = { u0: 5, v0: 3, u1: 30, v1: 26, h0: 14, h1: 28 }
      const top: Box = { u0: 8, v0: 5, u1: 23, v1: 18, h0: 28, h1: 39 }
      const stack: [Box, Color][] = [[low, 0x2b7480], [high, 0xa33c4e], [top, 0x5b4a94]]
      for (const [box, color] of stack) {
        drawBox(b, box, color, mix(color, INK, 0.45))
        drawRibs(b, box, color, 3)
        // Steel frame of the container.
        drawBand(b, box, box.h1 - box.h0 - 1, mix(color, 0xffffff, 0.3))
      }
      drawSign(b, top, 'left', 2, 2, ['ppppppppppp', 'p.w.www.w.p', 'pwwww.wwwwp', 'p.w.www.w.p', 'pw.ww.ww.wp', 'ppppppppppp'], { p: PINK, w: WHITE })
      drawCooler(b, 23, 15, 28)
      drawAntenna(b, 11, 8, 39, 8)
      drawDoor(b, low, 'left', 12, 0xd8773a)
      glow(b, low, 'left', 11, 12, 7, 1, CYAN)
      return [
        ...panes(low, 'left', [3, 20], [4], 5, 6),
        ...panes(low, 'right', [4, 16], [4], 6, 6),
        ...panes(high, 'left', [3, 16], [4], 6, 6),
        ...panes(high, 'right', [3, 14], [4], 6, 6),
      ]
    },
  },
  {
    name: 'Megablock',
    frame: 0x8088a5,
    draw(b) {
      const body: Box = { u0: 5, v0: 5, u1: 27, v1: 27, h0: 0, h1: 50 }
      const wall = 0x4e5270
      drawBox(b, { u0: 2, v0: 2, u1: 30, v1: 30, h0: 0, h1: 3 }, 0x3a3d55, 0x565a78)
      drawWalls(b, body, wall)
      drawRibs(b, body, wall, 11)
      drawFlatRoof(b, body, 0x6d7394, 0x2b2d42)
      drawBand(b, { ...body, u1: 28, v1: 28, h0: 50 }, 0, CYAN)
      drawCooler(b, 8, 9, 53)
      drawCooler(b, 18, 9, 53)
      drawAntenna(b, 11, 21, 53, 7)
      // Balconies below the windows.
      for (const h of [14, 23, 32, 41]) {
        fillPolygon(b, onWall(body, 'left', 1, h - 3, 9, 2), 0x2c2f47)
        fillPolygon(b, onWall(body, 'right', 4, h - 3, 15, 2), 0x232540)
      }
      // A tall advertisement: a face with a visor.
      fillPolygon(b, onWall(body, 'left', 11, 15, 10, 32), PINK)
      fillPolygon(b, onWall(body, 'left', 12, 16, 8, 30), SCREEN)
      drawSign(b, body, 'left', 12, 32, ['..pppp..', '.pppppp.', 'pppppppp', 'ppssssss', 'pcccccc.', 'ppssssss', 'pp.ssss.', 'pp.srrs.', 'p...ss..', '..ssss..', '.pppppp.', 'pppppppp'], { p: 0xb03cff, s: 0xffb59a, c: CYAN, r: RED })
      drawSign(b, body, 'left', 13, 18, ['c.cccc', 'cc..c.', 'c.cccc', '......', 'cccccc', '.c..c.', 'cccc.c', '......', 'c.cc.c', 'cccccc', '..cc..'], { c: CYAN })
      drawDoor(b, body, 'left', 13, 0x1fa9b8)
      return [
        ...panes(body, 'left', [3], [14, 23, 32, 41], 6, 5),
        ...panes(body, 'right', [6], [14, 23, 32, 41], 11, 5),
      ]
    },
  },
  {
    name: 'Noodle bar',
    frame: 0xb98ad0,
    draw(b) {
      const body: Box = { u0: 2, v0: 3, u1: 30, v1: 28, h0: 0, h1: 27 }
      const wall = 0x51306e
      drawWalls(b, body, wall)
      drawFlatRoof(b, body, 0x7b4a99, 0x2a2140)
      drawBand(b, { ...body, u1: 31, v1: 29, h0: 27 }, 0, PINK)
      drawCooler(b, 20, 6, 30)
      // Roof sign with a steaming bowl.
      const sign: Box = { u0: 5, v0: 21, u1: 27, v1: 23, h0: 31, h1: 46 }
      for (const u of [7, 23]) drawBox(b, { u0: u, v0: 21, u1: u + 2, v1: 23, h0: 28, h1: 32 }, 0x3b3f57, 0x3b3f57)
      drawBox(b, sign, CYAN, 0x9ff6fa)
      glow(b, sign, 'left', 1, 1, 20, 13, SCREEN)
      drawSign(b, sign, 'left', 2, 2, ['...w..w........c..', '..w..w.....cccccc.', '...w..w......c.c..', 'nnnnnnnnn..cccccc.', 'rrrrrrrrr....c....', 'rwrwrwrwr..cccccc.', '.rrrrrrr...c.c..c.', '..rrrrr....cc.cc..'], { w: WHITE, n: 0xffc98a, r: RED, c: PINK })
      // Open counter below an awning.
      glow(b, body, 'left', 2, 2, 15, 9, 0xff8a4a)
      fillPolygon(b, onWall(body, 'left', 2, 2, 15, 4), 0x6a3a3a)
      for (const t of [4, 9, 14]) glow(b, body, 'left', t, 2, 2, 5, 0x2a1b33)
      drawDoor(b, body, 'left', 20, 0x25a5b5)
      for (let i = 0; i < 7; i++) {
        const u = body.u0 + i * 4
        const color = i % 2 ? 0x2a1b45 : PINK
        fillPolygon(b, [at(u, 28, 15), at(u + 4, 28, 15), at(u + 4, 32, 11), at(u, 32, 11)], color)
        fillPolygon(b, [at(u, 32, 11), at(u + 4, 32, 11), at(u + 4, 32, 9), at(u, 32, 9)], mix(color, INK, 0.25))
      }
      // Paper lanterns at the corner.
      for (const v of [30, 25]) drawBox(b, { u0: 30, v0: v - 2, u1: 32, v1: v, h0: 11, h1: 15 }, RED, 0xff9a70)
      return [
        ...panes(body, 'left', [3, 9, 15, 21], [18], 4, 6),
        ...panes(body, 'right', [6, 16], [3, 17], 6, 6),
      ]
    },
  },
  {
    name: 'Corpo tower',
    frame: 0x3d4a70,
    draw(b) {
      const base: Box = { u0: 4, v0: 4, u1: 28, v1: 28, h0: 0, h1: 5 }
      const body: Box = { u0: 7, v0: 7, u1: 25, v1: 25, h0: 0, h1: 51 }
      const crown: Box = { u0: 10, v0: 10, u1: 22, v1: 22, h0: 51, h1: 63 }
      const wall = 0x262b45
      drawBox(b, base, 0x353a58, 0x4a5075)
      drawBand(b, base, 4, RED)
      drawBox(b, body, wall, 0x3a4060)
      drawBox(b, crown, wall, 0x191c2f)
      // Lines of light along the edges.
      for (const box of [body, crown]) {
        const height = box.h1 - box.h0
        glow(b, box, 'left', 0, 0, 1, height, CYAN)
        glow(b, box, 'right', box.v1 - box.v0 - 1, 0, 1, height, 0x1794a8)
        drawBand(b, box, height - 1, CYAN)
      }
      const logo = ['...rr...', '..rrrr..', '.rr..rr.', 'rr.rr.rr', '..rrrr..']
      drawSign(b, crown, 'left', 2, 3, logo, { r: RED })
      drawSign(b, crown, 'right', 2, 3, logo, { r: 0xc22f38 })
      drawAntenna(b, 14, 14, 63, 9)
      drawAntenna(b, 18, 12, 63, 5)
      glow(b, body, 'left', 5, 0, 8, 11, CYAN)
      glow(b, body, 'left', 6, 0, 6, 10, 0x10131f)
      return [
        ...panes(body, 'left', [3], [15, 24, 33, 42], 12, 5),
        ...panes(body, 'right', [3], [15, 24, 33, 42], 12, 5),
      ]
    },
  },
  {
    name: 'Clinic',
    frame: 0x56607c,
    draw(b) {
      const main: Box = { u0: 2, v0: 2, u1: 30, v1: 18, h0: 0, h1: 30 }
      const annex: Box = { u0: 2, v0: 18, u1: 19, v1: 30, h0: 0, h1: 14 }
      const wall = 0xa9b4c8
      drawWalls(b, main, wall)
      fillPolygon(b, onWall(main, 'left', 0, 26, 28, 4), 0x2f3650)
      fillPolygon(b, onWall(main, 'right', 0, 26, 16, 4), 0x23283f)
      drawFlatRoof(b, main, 0x3f4763, 0x252a40)
      drawBand(b, { ...main, u1: 31, v1: 19, h0: 30 }, 0, CYAN)
      drawCooler(b, 21, 5, 33)
      // Sign with a cross and a pulse.
      const sign: Box = { u0: 3, v0: 11, u1: 20, v1: 13, h0: 33, h1: 46 }
      drawBox(b, sign, CYAN, 0x9ff6fa)
      glow(b, sign, 'left', 1, 1, 15, 11, SCREEN)
      drawSign(b, sign, 'left', 2, 2, ['..rrr........', '..rrr.....c..', '..rrr.....c..', 'rrrrrrr..c.c.', 'rrrrrrr..c.c.', 'rrrrrrrcc..cc', '..rrr........', '..rrr........', '..rrr........'], { r: RED, c: CYAN })
      drawWalls(b, annex, wall)
      drawTop(b, annex, 0x4a5272)
      drawBand(b, annex, 12, PINK)
      // Tanks on the terrace.
      for (const u of [4, 10]) {
        drawBox(b, { u0: u, v0: 21, u1: u + 4, v1: 25, h0: 14, h1: 19 }, 0x5fd68a, 0xb8ffd0)
        drawBand(b, { u0: u, v0: 21, u1: u + 4, v1: 25, h0: 14, h1: 19 }, 2, 0x2d5a55)
      }
      drawDoor(b, main, 'left', 20, 0xe0457b)
      return [
        ...panes(main, 'left', [3, 11, 20], [18], 5, 6),
        ...panes(main, 'right', [4], [5, 17], 8, 6),
        ...panes(annex, 'left', [3, 10], [4], 4, 6),
        ...panes(annex, 'right', [3], [4], 6, 6),
      ]
    },
  },
]
