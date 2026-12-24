/** A plain RGBA image, so artwork can be made and tested without a browser. */
export interface PixelBuffer {
  width: number
  height: number
  data: Uint8ClampedArray<ArrayBuffer>
}

/** Colours are written as 0xRRGGBB. */
export type Color = number
/** Colour of the line around small figures. */
const INK = 0x2a2740
export type XY = readonly [x: number, y: number]

export function createBuffer(width: number, height: number): PixelBuffer {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) }
}

export function setPixel(b: PixelBuffer, x: number, y: number, color: Color): void {
  if (x < 0 || y < 0 || x >= b.width || y >= b.height) return
  const i = (y * b.width + x) * 4
  b.data[i] = color >> 16
  b.data[i + 1] = (color >> 8) & 0xff
  b.data[i + 2] = color & 0xff
  b.data[i + 3] = 255
}

export function getPixel(b: PixelBuffer, x: number, y: number): Color {
  const i = (y * b.width + x) * 4
  return (b.data[i] << 16) | (b.data[i + 1] << 8) | b.data[i + 2]
}

export function isOpaque(b: PixelBuffer, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= b.width || y >= b.height) return false
  return b.data[(y * b.width + x) * 4 + 3] > 0
}

/** Pixels whose centre lies inside the polygon, without any smoothing. */
export function polygonPixels(points: readonly XY[]): XY[] {
  const ys = points.map((p) => p[1])
  const found: XY[] = []
  for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
    const cy = y + 0.5
    const crossings: number[] = []
    points.forEach(([x1, y1], i) => {
      const [x2, y2] = points[(i + 1) % points.length]
      if (y1 <= cy !== y2 <= cy) crossings.push(x1 + ((cy - y1) / (y2 - y1)) * (x2 - x1))
    })
    crossings.sort((a, b) => a - b)
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      for (let x = Math.ceil(crossings[i] - 0.5); x + 0.5 < crossings[i + 1]; x++) found.push([x, y])
    }
  }
  return found
}

export function fillPolygon(b: PixelBuffer, points: readonly XY[], color: Color): void {
  for (const [x, y] of polygonPixels(points)) setPixel(b, x, y, color)
}

/** Mixes two colours; amount 0 gives a, 1 gives b. */
export function mix(a: Color, b: Color, amount: number): Color {
  const channel = (shift: number) => {
    const from = (a >> shift) & 0xff
    return Math.round(from + (((b >> shift) & 0xff) - from) * amount) << shift
  }
  return channel(16) | channel(8) | channel(0)
}

/** Darkens every pixel at the edge of the drawing. */
export function darkenEdge(b: PixelBuffer, color: Color, amount: number): void {
  const edge: XY[] = []
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      if (!isOpaque(b, x, y)) continue
      if (!isOpaque(b, x - 1, y) || !isOpaque(b, x + 1, y) || !isOpaque(b, x, y - 1) || !isOpaque(b, x, y + 1)) {
        edge.push([x, y])
      }
    }
  }
  for (const [x, y] of edge) setPixel(b, x, y, mix(getPixel(b, x, y), color, amount))
}

/** Draws a line of one pixel around the drawing. */
export function addOutline(b: PixelBuffer, color: Color = INK): void {
  const outline: XY[] = []
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      if (isOpaque(b, x, y)) continue
      if (isOpaque(b, x + 1, y) || isOpaque(b, x - 1, y) || isOpaque(b, x, y + 1) || isOpaque(b, x, y - 1)) {
        outline.push([x, y])
      }
    }
  }
  for (const [x, y] of outline) setPixel(b, x, y, color)
}

/**
 * Pictures of an animal from the side, one per column, each with an outline. The rows of text look
 * to the right; the second row of the sheet holds the same pictures mirrored.
 */
export function drawSideSheet(pictures: readonly (readonly string[])[], palette: Record<string, Color>): PixelBuffer {
  const width = pictures[0][0].length + 2
  const height = pictures[0].length + 2
  const sheet = createBuffer(width * pictures.length, height * 2)
  for (const row of [0, 1]) {
    pictures.forEach((lines, column) => {
      lines.forEach((line, y) => {
        ;[...line].forEach((key, x) => {
          if (key === '.') return
          setPixel(sheet, column * width + 1 + (row === 0 ? x : line.length - 1 - x), row * height + 1 + y, palette[key])
        })
      })
    })
  }
  addOutline(sheet)
  return sheet
}

/** Polygon along the left and right edge of the drawing, following the pixel steps. */
export function traceOutline(b: PixelBuffer): XY[] {
  const left: XY[] = []
  const right: XY[] = []
  for (let y = 0; y < b.height; y++) {
    let min = -1
    let max = -1
    for (let x = 0; x < b.width; x++) {
      if (!isOpaque(b, x, y)) continue
      if (min < 0) min = x
      max = x + 1
    }
    if (min < 0) continue
    left.push([min, y], [min, y + 1])
    right.push([max, y], [max, y + 1])
  }
  const points = [...right, ...left.reverse()]
  // Drop points in the middle of straight vertical runs.
  return points.filter((p, i) => {
    const before = points[(i + points.length - 1) % points.length]
    const after = points[(i + 1) % points.length]
    return !(before[0] === p[0] && after[0] === p[0])
  })
}
