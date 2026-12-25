import { type Company, SYMBOL } from '@/market/types'

/** The price is on one side of the line, and the notice comes when it gets to the other. */
export type Line = {
  price: number
  /** Where the line is, seen from the price. */
  side: 'above' | 'below'
  /** When the price crossed it, in milliseconds. */
  crossedAt: number | null
}

export type Watch = Company & { line: Line | null }

export function drawLine(line: number, price: number): Line {
  return { price: line, side: line >= price ? 'above' : 'below', crossedAt: null }
}

/** Marks the line when the price has reached it. Gives back the same watch when nothing changed. */
export function checkLine(watch: Watch, price: number, now: number): Watch {
  const { line } = watch
  if (!line || line.crossedAt !== null) return watch
  const reached = line.side === 'above' ? price >= line.price : price <= line.price
  return reached ? { ...watch, line: { ...line, crossedAt: now } } : watch
}

/** How much the price has to move to reach the line, as a part of the price. */
export function distance(line: Line, price: number): number {
  return Math.abs(line.price - price) / price
}

/**
 * The depths of a nautical chart: the closer to the coast, the bluer the water.
 * The list and the chart use the same limits.
 */
export const DEPTHS = [0.005, 0.015, 0.03] as const

/** From 0, next to the line, to 3, far from it. */
export function depth(part: number): 0 | 1 | 2 | 3 {
  const level = DEPTHS.findIndex((limit) => part < limit)
  return (level === -1 ? 3 : level) as 0 | 1 | 2 | 3
}

/** Reads a saved list and drops whatever does not have the right form. */
export function readWatches(text: string | null): Watch[] | null {
  if (text === null) return null
  try {
    const data: unknown = JSON.parse(text)
    return Array.isArray(data) ? data.filter(isWatch) : null
  } catch {
    return null
  }
}

function isWatch(value: unknown): value is Watch {
  const { symbol, name, line } = (value ?? {}) as Partial<Watch>
  return (
    typeof symbol === 'string' &&
    SYMBOL.test(symbol) &&
    typeof name === 'string' &&
    (line === null ||
      (typeof line === 'object' &&
        Number.isFinite(line.price) &&
        line.price > 0 &&
        (line.side === 'above' || line.side === 'below') &&
        (line.crossedAt === null || Number.isFinite(line.crossedAt))))
  )
}
