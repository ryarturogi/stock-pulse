/** Points of a screen in the picture, from 0 to 1. Rows go from the bottom to the top, columns to the right. */
export type Grid = [number, number][][]
export type Place = { x: number; y: number }

const mix = (a: number, b: number, part: number) => a + (b - a) * part

/** Where a point of the screen is in the picture. `u` goes to the right and `v` goes up. */
export function toPicture(grid: Grid, u: number, v: number): Place {
  const rows = grid.length - 1
  const columns = (grid[0]?.length ?? 1) - 1
  const row = Math.min(Math.max(Math.floor(v * rows), 0), rows - 1)
  const column = Math.min(Math.max(Math.floor(u * columns), 0), columns - 1)
  const [across, up] = [u * columns - column, v * rows - row]
  const at = (j: number, i: number) => grid[j]?.[i] ?? [0, 0]
  const axis = (n: 0 | 1) =>
    mix(
      mix(at(row, column)[n], at(row, column + 1)[n], across),
      mix(at(row + 1, column)[n], at(row + 1, column + 1)[n], across),
      up,
    )
  return { x: axis(0), y: axis(1) }
}

/** The way back. The screens bend very little, so a few corrections from the middle are enough. */
export function toScreen(grid: Grid, { x, y }: Place): { u: number; v: number } {
  let [u, v] = [0.5, 0.5]
  const step = 0.01
  for (let i = 0; i < 12; i++) {
    const here = toPicture(grid, u, v)
    const right = toPicture(grid, u + step, v)
    const up = toPicture(grid, u, v + step)
    const [a, b] = [(right.x - here.x) / step, (up.x - here.x) / step]
    const [c, d] = [(right.y - here.y) / step, (up.y - here.y) / step]
    const size = a * d - b * c
    if (size === 0) break
    const [dx, dy] = [x - here.x, y - here.y]
    u += (d * dx - b * dy) / size
    v += (a * dy - c * dx) / size
  }
  return { u, v }
}

/** The part of the picture that the canvas shows, from 0 to 1. */
export type View = [x: number, y: number, width: number, height: number]

/** The part of the picture that is always in sight. */
const EDGE = 0.965

/** The part of the picture that fits in the canvas, with the large screen in the middle. */
export function viewOf(width: number, height: number, grid: Grid): View {
  const points = grid.flat()
  const sides = (axis: 0 | 1): [number, number] => {
    const all = points.map((point) => point[axis])
    return [Math.min(...all), Math.max(...all)]
  }
  const middle = (axis: 0 | 1) => (sides(axis)[0] + sides(axis)[1]) / 2
  const shape = width / height / (16 / 9)
  // A little less than the picture, so that the camera can move.
  const full = EDGE * Math.min(1, shape)
  // In a tall window the camera goes closer, until the screen takes most of the width.
  const [left, right] = sides(0)
  const w = shape < 0.8 ? Math.min(full, Math.max(full * 0.68, (right - left) * 1.12)) : full
  const h = w / shape
  const start = (center: number, size: number) =>
    Math.min(Math.max(center - size / 2, (1 - EDGE) / 2), (1 + EDGE) / 2 - size)
  return [start(middle(0), w), start(middle(1), h), w, h]
}
