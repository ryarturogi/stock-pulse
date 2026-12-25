import { type Point, RANGES, type Range } from '@/market/types'
import type { Line } from '@/watch/watch'

export type Scale = (value: number) => number

export function linear(from: [number, number], to: [number, number]): Scale {
  const ratio = (to[1] - to[0]) / (from[1] - from[0])
  return (value) => to[0] + (value - from[0]) * ratio
}

/** The prices that the chart shows: all the points, and the line with some room beyond it. */
export function priceLimits(points: Point[], line: Line | null): [number, number] {
  const prices = points.map(({ price }) => price)
  if (line) prices.push(line.price)
  const [low, high] = [Math.min(...prices), Math.max(...prices)]
  const room = Math.max((high - low) * 0.14, high * 0.004)
  return [low - room, high + room]
}

/** Round values between two limits, about `count` of them. */
export function priceTicks([low, high]: [number, number], count: number): number[] {
  const rough = (high - low) / count
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 5].find((n) => n * power >= rough) ?? 10) * power
  const first = Math.ceil(low / step)
  return Array.from({ length: Math.floor(high / step) - first + 1 }, (_, i) => (first + i) * step)
}

const TICK: Record<Range, number> = { hour: 600_000, day: 4 * 3_600_000, week: 86_400_000 }

/** Round moments in the visitor's time zone. */
export function timeTicks(range: Range, now: number): number[] {
  const start = now - RANGES[range]
  const step = TICK[range]
  // With the offset, days start at midnight here and not in London.
  const offset = new Date(now).getTimezoneOffset() * 60_000
  const first = Math.ceil((start - offset) / step)
  const last = Math.floor((now - offset) / step)
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step + offset)
}
