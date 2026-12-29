import type { PetKind } from '../pets'
import type { World } from '../worlds'
import { type Color, type PixelBuffer, drawSideSheet } from './buffer'

interface PetArt {
  /** Body without the lower legs; the same in every step. */
  body: string[]
  legs: [string, string][]
  sitting: string[]
  palette: Record<string, Color>
}

// b coat, s stripe or shine, d far legs, w white, e eye, n nose, f ear, r collar, t tail.
const ART: Record<PetKind, PetArt> = {
  cat: {
    body: ['t......b.b.', 't......bbb.', '.t.....bebn', '..bsbsbbww.', '..bsbsbbb..', '..bbwwwbb..'],
    legs: [
      ['..db...db..', '.d..b.d..b.'],
      ['..bd...bd..', '..bd...bd..'],
      ['..bd...bd..', '.b..d.b..d.'],
    ],
    sitting: ['.....b.b...', '.....bbb...', '.....bebn..', '.....bww...', '....sbwb...', '...bsbwb...', 't..sbbwb...', '.ttbbbww...'],
    palette: { b: 0xf08c34, s: 0xc4601f, d: 0xb35a22, w: 0xfff0dc, e: 0x191930, n: 0xf2a0a0, t: 0xd9742a },
  },
  dog: {
    body: ['........bb...', '.......bbbb..', 't.....fbebsn.', '.t....fbbss..', '..t...frrr...', '..bsssbbbb...', '..bbbbbbbb...'],
    legs: [
      ['..db....db...', '.d..b..d..b..'],
      ['..bd....bd...', '..bd....bd...'],
      ['..bd....bd...', '.b..d..b..d..'],
    ],
    sitting: ['......bb.....', '.....bbbb....', '....fbebsn...', '....fbbss....', '....frrr.....', '....sbbb.....', '...sbbbb.....', 't..bbbdb.....', '.ttbbbdbb....'],
    palette: { b: 0x34323f, s: 0x625f74, d: 0x24222d, e: 0xffd75e, n: 0x0f0e16, f: 0x1b1a24, r: 0xe8594f, t: 0x34323f },
  },
}

/** In the neon city both are machines: chrome with lights. */
const NEON_PALETTES: Record<PetKind, Record<string, Color>> = {
  cat: { b: 0xb9c4dd, s: 0xff2e88, d: 0x6c7593, w: 0xe8f0ff, e: 0x18bccb, n: 0xff2e88, t: 0x25e6f2 },
  dog: { b: 0x5a628a, s: 0x25e6f2, d: 0x3b4060, e: 0xff4338, n: 0x25e6f2, f: 0x3b4060, r: 0xf5d90a, t: 0x8d97b8 },
}

/** Size of one picture, including the outline of one pixel. */
export function petSize(kind: PetKind): { width: number; height: number } {
  const { sitting } = ART[kind]
  return { width: sitting[0].length + 2, height: sitting.length + 2 }
}

/** The walk cycle and a sitting picture; the first row looks to the right, the second to the left. */
export function drawPetSheet(kind: PetKind, world: World = 'town'): PixelBuffer {
  const { body, legs, sitting } = ART[kind]
  const palette = world === 'neon' ? NEON_PALETTES[kind] : ART[kind].palette
  const steps = [0, 1, 2, 1].map((step) => [...body, ...legs[step]])
  return drawSideSheet([...steps, sitting], palette)
}
