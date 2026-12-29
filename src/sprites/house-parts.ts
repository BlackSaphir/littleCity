import { type Color, type PixelBuffer, type XY, fillPolygon, mix } from './buffer'

/** The bottom 32 rows of a sprite cover the plot's ground diamond. */
export const HOUSE_W = 64
export const HOUSE_H = 92
/** Sprite pixel that sits on the centre of the plot. */
export const HOUSE_ANCHOR = { x: 32, y: HOUSE_H - 16 }

export const INK = 0x1b1a2e

/**
 * House coordinates: u runs down-right and v down-left along the ground from
 * the back corner of the plot (0 to 32), h is the height. All in art pixels.
 */
export function at(u: number, v: number, h: number): XY {
  return [HOUSE_ANCHOR.x + u - v, HOUSE_H - 32 + (u + v) / 2 - h]
}

export interface Box {
  u0: number
  v0: number
  u1: number
  v1: number
  h0: number
  h1: number
}

/** The two walls that face the viewer. */
export type Wall = 'left' | 'right'

/** A rectangle on a wall; `along` is counted from the wall's left end on screen. */
export function onWall(box: Box, wall: Wall, along: number, bottom: number, width: number, height: number): XY[] {
  const p = (t: number, h: number) =>
    wall === 'left' ? at(box.u0 + t, box.v1, box.h0 + h) : at(box.u1, box.v1 - t, box.h0 + h)
  return [
    p(along, bottom),
    p(along + width, bottom),
    p(along + width, bottom + height),
    p(along, bottom + height),
  ]
}

export const shade = (color: Color) => mix(color, 0x1f1d47, 0.32)

export function drawWalls(b: PixelBuffer, box: Box, color: Color): void {
  const width = box.u1 - box.u0
  const depth = box.v1 - box.v0
  const height = box.h1 - box.h0
  fillPolygon(b, onWall(box, 'left', 0, 0, width, height), color)
  fillPolygon(b, onWall(box, 'right', 0, 0, depth, height), shade(color))
  fillPolygon(b, onWall(box, 'left', 0, 0, width, 2), mix(color, INK, 0.3))
  fillPolygon(b, onWall(box, 'right', 0, 0, depth, 2), mix(shade(color), INK, 0.3))
}

export function drawTop(b: PixelBuffer, box: Box, color: Color): void {
  const { u0, v0, u1, v1, h1 } = box
  fillPolygon(b, [at(u0, v0, h1), at(u1, v0, h1), at(u1, v1, h1), at(u0, v1, h1)], color)
}

export function drawBox(b: PixelBuffer, box: Box, wall: Color, top: Color): void {
  drawWalls(b, box, wall)
  drawTop(b, box, top)
}

/** A flat roof with a raised rim. */
export function drawFlatRoof(b: PixelBuffer, box: Box, rim: Color, floor: Color): void {
  const slab = { ...box, u0: box.u0 - 1, v0: box.v0 - 1, u1: box.u1 + 1, v1: box.v1 + 1, h0: box.h1, h1: box.h1 + 3 }
  drawWalls(b, slab, rim)
  drawTop(b, slab, mix(rim, 0xffffff, 0.25))
  drawTop(b, { ...slab, u0: slab.u0 + 2, v0: slab.v0 + 2, u1: slab.u1 - 2, v1: slab.v1 - 2 }, floor)
}

export function drawDoor(b: PixelBuffer, box: Box, wall: Wall, along: number, color: Color): void {
  fillPolygon(b, onWall(box, wall, along - 1, 0, 7, 11), mix(color, INK, 0.6))
  fillPolygon(b, onWall(box, wall, along, 0, 5, 10), wall === 'left' ? color : shade(color))
}

export interface Pane {
  shape: XY[]
  frame: XY[]
}

function pane(box: Box, wall: Wall, along: number, bottom: number, width: number, height: number): Pane {
  return {
    shape: onWall(box, wall, along, bottom, width, height),
    frame: onWall(box, wall, along - 1, bottom - 1, width + 2, height + 2),
  }
}

/** Every combination of the given positions on one wall. */
export function panes(box: Box, wall: Wall, alongs: number[], bottoms: number[], width: number, height: number): Pane[] {
  return bottoms.flatMap((bottom) => alongs.map((along) => pane(box, wall, along, bottom, width, height)))
}

export interface Style {
  name: string
  frame: Color
  /** Draws the building and returns its 8 windows. */
  draw(b: PixelBuffer): Pane[]
}
