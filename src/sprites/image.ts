import type { World } from '../worlds'
import type { PixelBuffer } from './buffer'
import { type HouseSprite, drawHouse } from './houses'

/** Turns a pixel buffer into an image address. */
export function toDataUrl(buffer: PixelBuffer): string {
  const canvas = document.createElement('canvas')
  canvas.width = buffer.width
  canvas.height = buffer.height
  canvas.getContext('2d')!.putImageData(new ImageData(buffer.data, buffer.width, buffer.height), 0, 0)
  return canvas.toDataURL()
}

const houses = new Map<string, HouseSprite & { url: string }>()

/** A house sprite with its image address. Each combination is drawn only once. */
export function houseSprite(style: number, lit: number, world: World): HouseSprite & { url: string } {
  const key = `${world}/${style}/${lit}`
  let sprite = houses.get(key)
  if (!sprite) {
    const drawn = drawHouse(style, lit, world)
    sprite = { ...drawn, url: toDataUrl(drawn.image) }
    houses.set(key, sprite)
  }
  return sprite
}
