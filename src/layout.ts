import { type City, UNASSIGNED_COLOR, UNASSIGNED_NAME } from './model'

/** Size of one ground tile in art pixels. */
export const TILE_W = 32
export const TILE_H = 16

/** Houses stand on plots of 2x2 tiles. Streets are one tile wide. */
export const PLOT_TILES = 2
const HOUSES_PER_ROW = 3
/**
 * Tiles of garden behind the houses of a row, for each column in turn. With the plot and the street,
 * rows are 5 or 6 tiles apart, so that even a tower hides little of the house behind it.
 */
const GARDENS = [
  [2, 3],
  [3, 2],
] as const
/** How far the main street moves sideways at a bend. */
const BEND = 2

/** Tile coordinates: x runs down-right on screen, y runs down-left. */
export interface Point {
  x: number
  y: number
}

export interface Plot extends Point {
  /** null for a plot without a house. */
  houseId: string | null
}

export interface District {
  /** null for "Unassigned". */
  themeId: string | null
  name: string
  color: string
  /** Rows of tiles that belong to the district, on its side of the main street. */
  y: number
  height: number
  /** The first one is nearest to the outer edge of the city. */
  plots: Plot[]
  /** 0 is left of the main street, 1 is right of it. */
  column: 0 | 1
}

export interface Layout {
  /** City size in tiles. */
  width: number
  height: number
  districts: District[]
  /** One text per row of tiles, with a # for each street tile. */
  streets: string[]
  /** For each row of tiles, the x of the main street. */
  mainStreet: number[]
  /** Back tiles of ponds, which cover 2x2 tiles. */
  ponds: Point[]
  trees: Point[]
}

/** The same position always gives the same number from 0 to 1. */
export function noise(x: number, y: number): number {
  let n = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32
}

export function layoutCity(city: City): Layout {
  const themeIds = new Set(city.themes.map((theme) => theme.id))
  const groups = city.themes.map((theme) => ({
    themeId: theme.id as string | null,
    name: theme.name,
    color: theme.color,
    houseIds: city.houses.filter((h) => h.themeId === theme.id).map((h) => h.id),
  }))
  const homeless = city.houses.filter((h) => h.themeId === null || !themeIds.has(h.themeId))
  if (homeless.length > 0) {
    groups.push({
      themeId: null,
      name: UNASSIGNED_NAME,
      color: UNASSIGNED_COLOR,
      houseIds: homeless.map((h) => h.id),
    })
  }

  if (groups.length === 0) {
    return { width: 1, height: 1, districts: [], streets: ['.'], mainStreet: [0], ponds: [], trees: [] }
  }

  // Each district goes to the column that is shorter so far.
  const columns: [Row[], Row[]] = [[], []]
  groups.forEach((group, index) => {
    const column = columns[0].length <= columns[1].length ? columns[0] : columns[1]
    const count = Math.max(1, Math.ceil(group.houseIds.length / HOUSES_PER_ROW))
    for (let i = 0; i < count; i++) {
      const houseIds = group.houseIds.slice(i * HOUSES_PER_ROW, (i + 1) * HOUSES_PER_ROW)
      column.push({ group: index, houseIds: houseIds.length > 0 ? houseIds : [null], y: 0, setBack: false })
    }
  })

  const [left, right] = columns
  placeRows(left, GARDENS[0], 0)
  // Side streets of both columns that lie directly beside each other would look like one crooked street.
  for (const start of [2, 1, 3, 0]) {
    placeRows(right, GARDENS[1], start)
    if (!right.some((r) => left.some((l) => Math.abs(streetOf(l) - streetOf(r)) === 1))) break
  }
  const height = Math.max(...columns.flat().map(streetOf)) + 3

  // From the outer edges inwards: grass, houses, grass, main street with room for its bends.
  const mainX = 1 + rowWidth(left) + 1
  const width = right.length > 0 ? mainX + BEND + 2 + rowWidth(right) + 1 : mainX + BEND + 3
  const grid = Array.from({ length: height }, () => Array<boolean>(width).fill(false))
  const pave = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) grid[y][x] = true
  }

  // The main street bends at every other side street on the left, unless that would touch another street.
  const mainStreet: number[] = []
  const bends = left.filter((_, i) => i % 2 === 0).map(streetOf)
  let x = mainX
  for (let y = 0; y < height; y++) {
    if (bends.includes(y) && !right.some((r) => Math.abs(streetOf(r) - y) === 1)) {
      const next = x === mainX ? mainX + BEND : mainX
      pave(x, y, next, y)
      x = next
      mainStreet.push(mainX + BEND)
    } else {
      grid[y][x] = true
      mainStreet.push(x)
    }
  }

  const districts = groups.map((group, index): District => {
    const column = left.some((row) => row.group === index) ? 0 : 1
    const rows = columns[column].filter((row) => row.group === index)
    const all = columns[column]
    const before = all[all.indexOf(rows[0]) - 1]
    const y = before ? streetOf(before) + 1 : 0
    return {
      themeId: group.themeId,
      name: group.name,
      color: group.color,
      y,
      height: streetOf(rows[rows.length - 1]) + 1 - y,
      plots: rows.flatMap((row) =>
        row.houseIds.map((houseId, i) => ({ ...plotAt(row, i, column, width), houseId })),
      ),
      column,
    }
  })

  // A side street passes all houses of its row. Every other one leaves the city.
  columns.forEach((rows, column) =>
    rows.forEach((row, i) => {
      const y = streetOf(row)
      const end = i % 2 === 0 ? 0 : 1
      pave(mainStreet[y], y, column === 0 ? end : width - 1 - end, y)

      // A lane beside the first house of the next row makes a block, if it is not too close to the main street.
      const next = rows[i + 1]
      if (!next) return
      const lane = plotAt(next, 0, column, width).x + (column === 0 ? PLOT_TILES : -1)
      if (column === 0 ? lane <= mainX - 3 : lane >= mainX + BEND + 3) pave(lane, y, lane, streetOf(next))
    }),
  )

  const plots = districts.flatMap((d) => d.plots)
  const isFree = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && !grid[y][x] &&
    !plots.some((p) => x >= p.x && x < p.x + PLOT_TILES && y >= p.y && y < p.y + PLOT_TILES)

  const ponds: Point[] = []
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      if (![0, 1].every((dy) => [0, 1].every((dx) => isFree(x + dx, y + dy)))) continue
      if (ponds.every((p) => Math.abs(p.x - x) + Math.abs(p.y - y) >= 13)) ponds.push({ x, y })
    }
  }

  const trees: Point[] = []
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const onPond = ponds.some((p) => x >= p.x && x < p.x + 2 && y >= p.y && y < p.y + 2)
      // Trees stay away from the visible walls of houses, which hold the windows.
      const hidesHouse = plots.some((p) => x >= p.x && x <= p.x + PLOT_TILES && y >= p.y && y <= p.y + PLOT_TILES)
      if (isFree(x, y) && !onPond && !hidesHouse && noise(x, y) > 0.6) trees.push({ x, y })
    }
  }

  return {
    width,
    height,
    districts,
    streets: grid.map((row) => row.map((street) => (street ? '#' : '.')).join('')),
    mainStreet,
    ponds,
    trees,
  }
}

/** Houses of one district that stand side by side along a street. */
interface Row {
  group: number
  /** null is the building plot of a district without houses. */
  houseIds: (string | null)[]
  /** Back tiles of the plots. */
  y: number
  /** Every other house stands one tile further from the street. */
  setBack: boolean
}

function streetOf(row: Row): number {
  return row.y + PLOT_TILES
}

/** Stacks the rows of a column from back to front. */
function placeRows(rows: Row[], gardens: readonly number[], start: number): void {
  let y = start
  rows.forEach((row, i) => {
    const garden = i === 0 ? 1 : gardens[i % gardens.length]
    row.setBack = garden === 3
    row.y = y + garden
    y = streetOf(row) + 1
  })
}

/** Distance between the plots of a row. Uneven houses need more, or they would hide each other. */
function plotStep(row: Row): number {
  return PLOT_TILES + (row.setBack ? 2 : 1)
}

function rowWidth(rows: Row[]): number {
  return Math.max(...rows.map((row) => (row.houseIds.length - 1) * plotStep(row) + PLOT_TILES))
}

/** Houses fill a row from the outer edge of the city towards the main street. */
function plotAt(row: Row, i: number, column: number, width: number): Point {
  const fromEdge = 1 + i * plotStep(row)
  return {
    x: column === 0 ? fromEdge : width - fromEdge - PLOT_TILES,
    y: row.setBack && i % 2 === 1 ? row.y - 1 : row.y,
  }
}

export function districtAt(layout: Layout, x: number, y: number): District | undefined {
  if (x < 0 || x >= layout.width) return undefined
  const column = x <= layout.mainStreet[y] ? 0 : 1
  return layout.districts.find((d) => d.column === column && y >= d.y && y < d.y + d.height)
}

export function isStreet(layout: Layout, x: number, y: number): boolean {
  return layout.streets[y]?.[x] === '#'
}

/** Art-pixel position of a tile coordinate, relative to the back corner of tile (0,0). */
export function toScreen(x: number, y: number): Point {
  return { x: ((x - y) * TILE_W) / 2, y: ((x + y) * TILE_H) / 2 }
}

/** Stacking order of something standing at this ground position. Larger is nearer. */
export function depthOf(x: number, y: number): number {
  return Math.round(((x + y) * TILE_H) / 2)
}

export function plotCentre(plot: Plot): Point {
  return { x: plot.x + PLOT_TILES / 2, y: plot.y + PLOT_TILES / 2 }
}
