import { type Layout, PLOT_TILES, TILE_H, TILE_W, districtAt, isStreet, noise, toScreen } from '../layout'
import { type Color, type PixelBuffer, createBuffer, fillPolygon, isOpaque, mix, polygonPixels, setPixel } from './buffer'

/** Thickness of the soil below the front edges of the city. */
export const SOIL_H = 8

const GRASS = 0x5f9a5b
const ASPHALT = 0x4d4f5f
const PAVEMENT = 0xc3c1c6
const KERB = 0x858694
const PATH = 0xc9b98d
const LINE = 0xe6e2d3
/** Widths in tiles. */
const PAVEMENT_W = 3 / 16
const KERB_W = 1 / 16
const SOIL = 0x6e4f43
const FLOWERS = [0xffe08a, 0xf5a3b5, 0xf4f1ff]

function parseColor(hex: string): Color {
  return Number.parseInt(hex.slice(1), 16)
}

/** Draws the ground of the whole city. The back corner of tile (0,0) is at x = height * 16, y = 0. */
export function drawGround(layout: Layout): PixelBuffer {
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
        drawGrass(x, y, color ? mix(GRASS, parseColor(color), isPlot(x, y) ? 0.75 : 0.3) : GRASS)
      }
    }
  }

  for (const pond of layout.ponds) drawPond(pond.x, pond.y)
  for (const plot of layout.districts.flatMap((d) => d.plots)) {
    if (plot.houseId === null) drawBuildingSite(plot.x, plot.y)
    // Houses that stand back from the street have a path to it.
    else if (!isStreet(layout, plot.x, plot.y + PLOT_TILES)) patch(plot.x + 0.75, plot.y + PLOT_TILES, plot.x + 1.25, plot.y + PLOT_TILES + 1, PATH)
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
    fillTile(x, y, (n) => (n > 0.93 ? mix(ASPHALT, 0xffffff, 0.07) : n < 0.07 ? mix(ASPHALT, 0, 0.1) : ASPHALT))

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
    for (const { dx, dy } of sides) strip(dx, dy, PAVEMENT_W + KERB_W, KERB)
    for (const { dx, dy } of sides) {
      const color = (districtAt(layout, x + dx, y + dy) ?? districtAt(layout, x, y))?.color
      strip(dx, dy, PAVEMENT_W, color ? mix(PAVEMENT, parseColor(color), 0.4) : PAVEMENT)
    }

    const alongX = street(-1, 0) || street(1, 0)
    const alongY = street(0, -1) || street(0, 1)
    const line = 1 / 16
    if (alongX && !alongY) {
      // Crossings only on streets in this direction; the streets are short and would look crowded.
      const crossing = isJunction(x - 1, y)
      if (crossing) for (let i = 0; i < 3; i++) patch(x + 0.05, y + 0.27 + i * 0.1875, x + 0.4, y + 0.27 + i * 0.1875 + 0.1, LINE)
      patch(x + (crossing ? 0.6 : 0.25), y + 0.5 - line, x + (crossing ? 0.95 : 0.75), y + 0.5 + line, LINE)
    }
    if (alongY && !alongX) patch(x + 0.5 - line, y + 0.25, x + 0.5 + line, y + 0.75, LINE)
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
      n > flowers ? FLOWERS[Math.floor(noise(py, px) * FLOWERS.length)]
      : n > 0.9 ? mix(base, 0xffffff, 0.12)
      : n < 0.12 ? mix(base, 0x123a3a, 0.2)
      : base,
    )
  }

  /** An empty plot, marked out for the first house of a district. */
  function drawBuildingSite(x: number, y: number): void {
    patch(x + 0.2, y + 0.2, x + 1.8, y + 1.8, 0xe9dcc0)
    patch(x + 0.27, y + 0.27, x + 1.73, y + 1.73, 0x9b7a5c)
    for (let i = 0; i < 4; i++) patch(x + 0.45 + i * 0.32, y + 0.45, x + 0.55 + i * 0.32, y + 1.55, 0x86674d)
  }

  function drawPond(x: number, y: number): void {
    patch(x + 0.45, y + 0.35, x + 1.55, y + 1.65, PATH)
    patch(x + 0.35, y + 0.45, x + 1.65, y + 1.55, PATH)
    patch(x + 0.55, y + 0.45, x + 1.45, y + 1.55, 0x4c8fc0)
    patch(x + 0.45, y + 0.55, x + 1.55, y + 1.45, 0x4c8fc0)
    patch(x + 0.7, y + 0.8, x + 0.8, y + 1.2, 0x9fd0ea)
    patch(x + 1.1, y + 0.7, x + 1.2, y + 0.95, 0x9fd0ea)
  }

  function drawSoil(): void {
    const surface = b.height - SOIL_H
    for (let x = 0; x < b.width; x++) {
      let bottom = surface - 1
      while (bottom >= 0 && !isOpaque(b, x, bottom)) bottom--
      if (bottom < 0) continue
      const side = x < (layout.height * TILE_W) / 2 ? SOIL : mix(SOIL, 0x1f1d47, 0.3)
      for (let d = 1; d <= SOIL_H; d++) {
        setPixel(b, x, bottom + d, noise(x, d) > 0.9 ? mix(side, 0xffffff, 0.15) : side)
      }
    }
  }
}
