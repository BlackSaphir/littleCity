import { type Layout, TILE_H, TILE_W, districtAt, isStreet, toScreen } from '../layout'
import { type Color, type PixelBuffer, createBuffer, fillPolygon, isOpaque, mix, polygonPixels, setPixel } from './buffer'

/** Thickness of the soil below the front edges of the city. */
export const SOIL_H = 8

const GRASS = 0x5f9a5b
const STREET = 0x777a8c
const KERB = 0xa9a9b4
const LINE = 0xd8d4c4
const SOIL = 0x6e4f43
const FLOWERS = [0xffe08a, 0xf5a3b5, 0xf4f1ff]

function parseColor(hex: string): Color {
  return Number.parseInt(hex.slice(1), 16)
}

/** The same position always gives the same number from 0 to 1. */
function noise(x: number, y: number): number {
  let n = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32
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
        const color = districtAt(layout, x, y)?.color
        drawGrass(x, y, color ? mix(GRASS, parseColor(color), 0.75) : GRASS)
      }
    }
  }

  for (const district of layout.districts) {
    const empty = district.plots.every((plot) => plot.houseId === null)
    district.plots.forEach((plot, i) => {
      if (plot.houseId !== null) return
      if (empty && i === 0) drawBuildingSite(plot.x, plot.y)
      else drawPark(plot.x, plot.y)
    })
  }

  drawSoil()
  return b

  function drawStreet(x: number, y: number): void {
    const street = (dx: number, dy: number) => isStreet(layout, x + dx, y + dy)
    const color = districtAt(layout, x, y)?.color
    patch(x, y, x + 1, y + 1, color ? mix(STREET, parseColor(color), 0.38) : STREET)
    const kerb = 1 / 8
    if (!street(0, -1)) patch(x, y, x + 1, y + kerb, KERB)
    if (!street(0, 1)) patch(x, y + 1 - kerb, x + 1, y + 1, KERB)
    if (!street(-1, 0)) patch(x, y, x + kerb, y + 1, KERB)
    if (!street(1, 0)) patch(x + 1 - kerb, y, x + 1, y + 1, KERB)
    const alongX = street(-1, 0) || street(1, 0)
    const alongY = street(0, -1) || street(0, 1)
    const line = 1 / 16
    if (alongX && !alongY) patch(x + 0.25, y + 0.5 - line, x + 0.75, y + 0.5 + line, LINE)
    if (alongY && !alongX) patch(x + 0.5 - line, y + 0.25, x + 0.5 + line, y + 0.75, LINE)
  }

  function drawGrass(x: number, y: number, base: Color): void {
    for (const [px, py] of polygonPixels([at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)])) {
      const n = noise(px, py)
      const flowers = districtAt(layout, x, y) ? 0.997 : 0.99
      const color =
        n > flowers ? FLOWERS[Math.floor(noise(py, px) * FLOWERS.length)]
        : n > 0.9 ? mix(base, 0xffffff, 0.12)
        : n < 0.12 ? mix(base, 0x123a3a, 0.2)
        : base
      setPixel(b, px, py, color)
    }
  }

  /** An empty plot, marked out for the first house of a district. */
  function drawBuildingSite(x: number, y: number): void {
    patch(x + 0.2, y + 0.2, x + 1.8, y + 1.8, 0xe9dcc0)
    patch(x + 0.27, y + 0.27, x + 1.73, y + 1.73, 0x9b7a5c)
    for (let i = 0; i < 4; i++) patch(x + 0.45 + i * 0.32, y + 0.45, x + 0.55 + i * 0.32, y + 1.55, 0x86674d)
  }

  function drawPark(x: number, y: number): void {
    // A pond keeps parks flat, so nothing in them needs a depth.
    patch(x + 0.45, y + 0.35, x + 1.55, y + 1.65, 0xc9b98d)
    patch(x + 0.35, y + 0.45, x + 1.65, y + 1.55, 0xc9b98d)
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
