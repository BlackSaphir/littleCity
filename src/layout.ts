import { type City, UNASSIGNED_COLOR, UNASSIGNED_NAME } from './model'

/** Size of one ground tile in art pixels. */
export const TILE_W = 32
export const TILE_H = 16

/** Plots are 2x2 tiles, separated by one-tile streets. */
export const PLOT_TILES = 2
const STEP = PLOT_TILES + 1
const PLOTS_PER_ROW = 4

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
  /** Inclusive of the streets on all four sides. */
  x: number
  y: number
  width: number
  height: number
  plots: Plot[]
  column: 0 | 1
}

export interface Layout {
  /** City size in tiles. */
  width: number
  height: number
  districts: District[]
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

  // Each district goes to the column that is shorter so far.
  const columns: { rows: number; plots: number; items: { group: (typeof groups)[number]; row: number; rows: number }[] }[] = [
    { rows: 0, plots: 0, items: [] },
    { rows: 0, plots: 0, items: [] },
  ]
  for (const group of groups) {
    const column = columns[0].rows <= columns[1].rows ? columns[0] : columns[1]
    const rows = Math.max(1, Math.ceil(group.houseIds.length / PLOTS_PER_ROW))
    column.items.push({ group, row: column.rows, rows })
    column.rows += rows
    column.plots = Math.max(column.plots, Math.min(PLOTS_PER_ROW, Math.max(1, group.houseIds.length)))
  }

  // Districts fill the width of their column; spare plots become small parks.
  const districts: District[] = []
  columns.forEach((column, index) => {
    const x = index === 0 ? 0 : columns[0].plots * STEP
    for (const { group, row, rows } of column.items) {
      const y = row * STEP
      const plots: Plot[] = []
      for (let i = 0; i < rows * column.plots; i++) {
        plots.push({
          x: x + 1 + (i % column.plots) * STEP,
          y: y + 1 + Math.floor(i / column.plots) * STEP,
          houseId: null,
        })
      }
      // With several rows, houses still fill the plots in order.
      group.houseIds.forEach((id, i) => (plots[i].houseId = id))
      districts.push({
        themeId: group.themeId,
        name: group.name,
        color: group.color,
        x,
        y,
        width: column.plots * STEP + 1,
        height: rows * STEP + 1,
        plots,
        column: index as 0 | 1,
      })
    }
  })

  return {
    width: (columns[0].plots + columns[1].plots) * STEP + 1,
    height: Math.max(columns[0].rows, columns[1].rows) * STEP + 1,
    districts,
  }
}

export function districtAt(layout: Layout, x: number, y: number): District | undefined {
  return layout.districts.find(
    (d) => x >= d.x && y >= d.y && x < d.x + d.width && y < d.y + d.height,
  )
}

export function isStreet(layout: Layout, x: number, y: number): boolean {
  return (x % STEP === 0 || y % STEP === 0) && districtAt(layout, x, y) !== undefined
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
