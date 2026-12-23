import { type PixelBuffer, createBuffer, darkenEdge, mix, setPixel } from './buffer'

/** The middle of the trunk stands 3 pixels above the bottom edge. */
export const TREE_W = 16
export const TREE_H = 24

const TRUNK = 0x7a5138
/** Colour and radius of the crown. */
const CROWNS = [
  { color: 0x4f9a4e, radius: 7 },
  { color: 0x3f8659, radius: 6 },
  { color: 0x7aa845, radius: 6 },
]
export const TREE_VARIANTS = CROWNS.length

export function drawTree(variant: number): PixelBuffer {
  const b = createBuffer(TREE_W, TREE_H)
  const { color, radius } = CROWNS[variant]
  for (let y = 14; y < TREE_H - 2; y++) {
    setPixel(b, 7, y, TRUNK)
    setPixel(b, 8, y, mix(TRUNK, 0x1f1d47, 0.35))
  }
  // Slightly higher than wide, lit from the upper left like the houses.
  const middle = 9
  for (let y = 0; y < TREE_H; y++) {
    for (let x = 0; x < TREE_W; x++) {
      const [dx, dy] = [x + 0.5 - TREE_W / 2, (y + 0.5 - middle) * 0.85]
      if (dx * dx + dy * dy > radius * radius) continue
      const light = dx + dy
      setPixel(b, x, y, light < -5 ? mix(color, 0xffffff, 0.22) : light > 3 ? mix(color, 0x1f1d47, 0.3) : color)
    }
  }
  darkenEdge(b, 0x1b1a2e, 0.35)
  return b
}
