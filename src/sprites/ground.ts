import { type Layout, PLOT_TILES, TILE_H, TILE_W, districtAt, isStreet, noise, toScreen } from '../layout'
import type { World } from '../worlds'
import { type Color, type PixelBuffer, createBuffer, fillPolygon, isOpaque, mix, polygonPixels, setPixel } from './buffer'

/** Thickness of the soil below the front edges of the city. */
export const SOIL_H = 8

interface GroundPalette {
  /** Grass, or concrete in the neon city. */
  open: Color
  asphalt: Color
  pavement: Color
  kerb: Color
  path: Color
  line: Color
  crossing: Color
  shore: Color
  water: Color
  /** Two reflections on a pond. */
  shine: readonly [Color, Color]
  soil: Color
  /** Single bright pixels: flowers, or lights and litter. */
  specks: readonly Color[]
}

const PALETTES: Record<World, GroundPalette> = {
  town: {
    open: 0x5f9a5b,
    asphalt: 0x4d4f5f,
    pavement: 0xc3c1c6,
    kerb: 0x858694,
    path: 0xc9b98d,
    line: 0xe6e2d3,
    crossing: 0xe6e2d3,
    shore: 0xc9b98d,
    water: 0x4c8fc0,
    shine: [0x9fd0ea, 0x9fd0ea],
    soil: 0x6e4f43,
    specks: [0xffe08a, 0xf5a3b5, 0xf4f1ff],
  },
  neon: {
    open: 0x34364d,
    asphalt: 0x1c1d2b,
    pavement: 0x5a5d78,
    kerb: 0x25e6f2,
    path: 0x6d7394,
    line: 0xf5d90a,
    crossing: 0xd5dcf0,
    shore: 0x6d7394,
    water: 0x0e7f86,
    shine: [0xff4fa0, 0x7ff5e0],
    soil: 0x23243a,
    specks: [0x25e6f2, 0xff2e88, 0x9aa3bf],
  },
}

/** Widths in tiles. */
const PAVEMENT_W = 3 / 16
const KERB_W = 1 / 16
/** Reflections on the wet streets of the neon city. */
const REFLECTIONS = [0xff2e88, 0x25e6f2, 0x8f3cff]

function parseColor(hex: string): Color {
  return Number.parseInt(hex.slice(1), 16)
}

/** Draws the ground of the whole city. The back corner of tile (0,0) is at x = height * 16, y = 0. */
export function drawGround(layout: Layout, world: World = 'town'): PixelBuffer {
  const palette = PALETTES[world]
  const neon = world === 'neon'
  const b = createBuffer(
    ((layout.width + layout.height) * TILE_W) / 2,
    ((layout.width + layout.height) * TILE_H) / 2 + SOIL_H,
  )
  const originX = (layout.height * TILE_W) / 2

  /** Tile coordinates to a pixel position; fractions address parts of a tile. */
  const at = (x: number, y: number): [number, number] => {
    const p = toScreen(x, y)
    return [originX + p.x, p.y]
  }
  const patch = (x0: number, y0: number, x1: number, y1: number, color: Color) =>
    fillPolygon(b, [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)], color)

  for (let y = 0; y < layout.height; y++) {
    for (let x = 0; x < layout.width; x++) {
      if (isStreet(layout, x, y)) {
        drawStreet(x, y)
      } else {
        // The colour is strong around the houses and faint in the gardens between them.
        const color = districtAt(layout, x, y)?.color
        const strength = isPlot(x, y) ? (neon ? 0.5 : 0.75) : neon ? 0.16 : 0.3
        const base = color ? mix(palette.open, parseColor(color), strength) : palette.open
        if (neon) drawConcrete(x, y, base)
        else drawGrass(x, y, base)
      }
    }
  }

  for (const pond of layout.ponds) drawPond(pond.x, pond.y)
  for (const plot of layout.districts.flatMap((d) => d.plots)) {
    if (plot.houseId === null) drawBuildingSite(plot.x, plot.y)
    // Houses that stand back from the street have a path to it.
    else if (!isStreet(layout, plot.x, plot.y + PLOT_TILES)) patch(plot.x + 0.75, plot.y + PLOT_TILES, plot.x + 1.25, plot.y + PLOT_TILES + 1, palette.path)
  }

  drawSoil()
  return b

  function isPlot(x: number, y: number): boolean {
    return layout.districts.some((d) =>
      d.plots.some((p) => x >= p.x && x < p.x + PLOT_TILES && y >= p.y && y < p.y + PLOT_TILES),
    )
  }

  /** Neutral asphalt between pavements. Each pavement has the colour of the district beside it. */
  function drawStreet(x: number, y: number): void {
    const street = (dx: number, dy: number) => isStreet(layout, x + dx, y + dy)
    const { asphalt } = palette
    fillTile(x, y, (n, px, py) => {
      if (neon) {
        // Puddles are short level streaks that mirror the signs.
        const [column, row] = [Math.floor((px + (py % 2) * 3) / 7), py]
        const puddle = noise(column, row)
        if (puddle > 0.8) return mix(asphalt, REFLECTIONS[Math.floor(noise(row >> 2, column >> 1) * REFLECTIONS.length)], 0.15 + (puddle - 0.8) * 2)
      }
      return n > 0.93 ? mix(asphalt, 0xffffff, 0.07) : n < 0.07 ? mix(asphalt, 0, 0.1) : asphalt
    })

    const sides: { dx: number; dy: number }[] = []
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if (!street(dx, dy)) sides.push({ dx, dy })
    // The pavements of two streets meet at the corners of a junction.
    for (const dx of [-1, 1]) {
      for (const dy of [-1, 1]) if (street(dx, 0) && street(0, dy) && !street(dx, dy)) sides.push({ dx, dy })
    }
    const span = (d: number, width: number) => (d < 0 ? [0, width] : d > 0 ? [1 - width, 1] : [0, 1])
    const strip = (dx: number, dy: number, width: number, color: Color) => {
      const [x0, x1] = span(dx, width)
      const [y0, y1] = span(dy, width)
      patch(x + x0, y + y0, x + x1, y + y1, color)
    }
    // All kerbs first, so that none of them crosses a pavement.
    const colorBeside = (dx: number, dy: number) => (districtAt(layout, x + dx, y + dy) ?? districtAt(layout, x, y))?.color
    for (const { dx, dy } of sides) {
      // In the neon city the kerb is a line of light in the colour of the district.
      const color = neon ? colorBeside(dx, dy) : undefined
      strip(dx, dy, PAVEMENT_W + KERB_W, color ? mix(parseColor(color), 0xffffff, 0.25) : palette.kerb)
    }
    for (const { dx, dy } of sides) {
      const color = colorBeside(dx, dy)
      strip(dx, dy, PAVEMENT_W, color ? mix(palette.pavement, parseColor(color), neon ? 0.25 : 0.4) : palette.pavement)
    }

    const alongX = street(-1, 0) || street(1, 0)
    const alongY = street(0, -1) || street(0, 1)
    const line = 1 / 16
    if (alongX && !alongY) {
      // Crossings only on streets in this direction; the streets are short and would look crowded.
      const crossing = isJunction(x - 1, y)
      if (crossing) for (let i = 0; i < 3; i++) patch(x + 0.05, y + 0.27 + i * 0.1875, x + 0.4, y + 0.27 + i * 0.1875 + 0.1, palette.crossing)
      patch(x + (crossing ? 0.6 : 0.25), y + 0.5 - line, x + (crossing ? 0.95 : 0.75), y + 0.5 + line, palette.line)
    }
    if (alongY && !alongX) patch(x + 0.5 - line, y + 0.25, x + 0.5 + line, y + 0.75, palette.line)
  }

  /** A street tile where at least three streets meet. */
  function isJunction(x: number, y: number): boolean {
    const exits = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => isStreet(layout, x + dx, y + dy))
    return isStreet(layout, x, y) && exits.length >= 3
  }

  /** Colours each pixel of a tile by its noise value from 0 to 1. */
  function fillTile(x: number, y: number, color: (n: number, px: number, py: number) => Color): void {
    for (const [px, py] of polygonPixels([at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)])) {
      setPixel(b, px, py, color(noise(px, py), px, py))
    }
  }

  function drawGrass(x: number, y: number, base: Color): void {
    const flowers = districtAt(layout, x, y) ? 0.997 : 0.99
    fillTile(x, y, (n, px, py) =>
      n > flowers ? palette.specks[Math.floor(noise(py, px) * palette.specks.length)]
      : n > 0.9 ? mix(base, 0xffffff, 0.12)
      : n < 0.12 ? mix(base, 0x123a3a, 0.2)
      : base,
    )
  }

  /** Slabs with dark joints, some of them worn. */
  function drawConcrete(x: number, y: number, base: Color): void {
    const slab = (sx: number, sy: number) => mix(base, 0x0d0c1c, noise(x * 2 + sx, y * 2 + sy) * 0.22)
    patch(x, y, x + 1, y + 1, mix(base, 0x0d0c1c, 0.45))
    for (const sx of [0, 1]) for (const sy of [0, 1]) patch(x + sx / 2, y + sy / 2, x + sx / 2 + 0.44, y + sy / 2 + 0.44, slab(sx, sy))
    for (const [px, py] of polygonPixels([at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)])) {
      if (noise(px, py) > 0.993) setPixel(b, px, py, palette.specks[Math.floor(noise(py, px) * palette.specks.length)])
    }
  }

  /** An empty plot, marked out for the first house of a district. */
  function drawBuildingSite(x: number, y: number): void {
    if (neon) {
      patch(x + 0.2, y + 0.2, x + 1.8, y + 1.8, 0xf5d90a)
      patch(x + 0.3, y + 0.3, x + 1.7, y + 1.7, 0x1a1a28)
      for (let i = 0; i < 4; i++) patch(x + 0.45 + i * 0.32, y + 0.45, x + 0.55 + i * 0.32, y + 1.55, 0x4a4d68)
      return
    }
    patch(x + 0.2, y + 0.2, x + 1.8, y + 1.8, 0xe9dcc0)
    patch(x + 0.27, y + 0.27, x + 1.73, y + 1.73, 0x9b7a5c)
    for (let i = 0; i < 4; i++) patch(x + 0.45 + i * 0.32, y + 0.45, x + 0.55 + i * 0.32, y + 1.55, 0x86674d)
  }

  function drawPond(x: number, y: number): void {
    patch(x + 0.45, y + 0.35, x + 1.55, y + 1.65, palette.shore)
    patch(x + 0.35, y + 0.45, x + 1.65, y + 1.55, palette.shore)
    patch(x + 0.55, y + 0.45, x + 1.45, y + 1.55, palette.water)
    patch(x + 0.45, y + 0.55, x + 1.55, y + 1.45, palette.water)
    patch(x + 0.7, y + 0.8, x + 0.8, y + 1.2, palette.shine[0])
    patch(x + 1.1, y + 0.7, x + 1.2, y + 0.95, palette.shine[1])
  }

  function drawSoil(): void {
    const surface = b.height - SOIL_H
    for (let x = 0; x < b.width; x++) {
      let bottom = surface - 1
      while (bottom >= 0 && !isOpaque(b, x, bottom)) bottom--
      if (bottom < 0) continue
      const side = x < (layout.height * TILE_W) / 2 ? palette.soil : mix(palette.soil, 0x1f1d47, 0.3)
      for (let d = 1; d <= SOIL_H; d++) {
        // Below the neon city there are more storeys, with a light here and there.
        const lamp = neon && d % 3 === 2 && x % 4 < 2 && noise(x >> 2, d) > 0.8
        if (lamp) setPixel(b, x, bottom + d, palette.specks[Math.floor(noise(d, x >> 2) * palette.specks.length)])
        else setPixel(b, x, bottom + d, noise(x, d) > 0.9 ? mix(side, 0xffffff, 0.15) : side)
      }
    }
  }
}
