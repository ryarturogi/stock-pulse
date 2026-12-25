import { type Company, type Point, type Quote, RANGES, type Range } from './types'

/**
 * Invented companies, so that nobody takes a simulated price for a real one.
 * `nerve` is how much a company moves from one minute to the next.
 */
export const DEMO_COMPANIES = [
  { symbol: 'HLYX', name: 'Halyx Robotics', base: 184, nerve: 1.5 },
  { symbol: 'NRVN', name: 'Norvane Air', base: 42.5, nerve: 1 },
  { symbol: 'TRLN', name: 'Tarlen Foods', base: 96, nerve: 0.4 },
  { symbol: 'OSMR', name: 'Osmara Health', base: 311, nerve: 0.7 },
  { symbol: 'QLRD', name: 'Quillard Books', base: 18.4, nerve: 0.5 },
  { symbol: 'VDRP', name: 'Vedrane Power', base: 67, nerve: 1.2 },
  { symbol: 'PLMR', name: 'Palmoor Hotels', base: 128, nerve: 0.6 },
  { symbol: 'KTRN', name: 'Ketterin Steel', base: 54, nerve: 1 },
  { symbol: 'LMRO', name: 'Lumarro Optics', base: 233, nerve: 1.4 },
  { symbol: 'CSTL', name: 'Costelle Fashion', base: 77, nerve: 0.8 },
  { symbol: 'BRKV', name: 'Brackvale Rail', base: 149, nerve: 0.7 },
  { symbol: 'ZNTL', name: 'Zantelle Labs', base: 402, nerve: 2.4 },
] as const satisfies readonly (Company & { base: number; nerve: number })[]

/** Each wave moves the price by up to `size` about once every `period`. */
const WAVES = [
  { period: 5 * 86_400_000, size: 0.05 },
  { period: 17 * 3_600_000, size: 0.025 },
  { period: 3 * 3_600_000, size: 0.012 },
  { period: 34 * 60_000, size: 0.006 },
  { period: 6 * 60_000, size: 0.003 },
  { period: 70_000, size: 0.0014 },
  { period: 9_000, size: 0.0005 },
]

/** The waves from this one on are the nervous ones, and they grow in a storm. */
const FAST = 3
const STORM = 55 * 60_000

/** A number from -1 to 1 that is always the same for the same input. */
function noise(seed: number, step: number): number {
  let hash = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(step | 0, 0xc2b2ae35)
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d)
  hash = Math.imul(hash ^ (hash >>> 12), 0x297a2d39)
  return ((hash ^ (hash >>> 15)) >>> 0) / 0x7fffffff - 1
}

function wave(seed: number, position: number): number {
  const step = Math.floor(position)
  const part = position - step
  const ease = part * part * (3 - 2 * part)
  return noise(seed, step) * (1 - ease) + noise(seed, step + 1) * ease
}

/**
 * The simulated price at any moment. It depends only on the company and the
 * time, so the server, every visitor and yesterday's chart agree without
 * storing anything.
 */
export function demoPrice(symbol: string, time: number): number {
  const index = DEMO_COMPANIES.findIndex((company) => company.symbol === symbol)
  const company = DEMO_COMPANIES[index]
  if (!company) throw new RangeError(`${symbol} is not in the demo market`)
  // Most of the time a price is calm, and sometimes it has an hour of storm.
  const storm = Math.max(0, wave(index * 31 + WAVES.length, time / STORM))
  const nerve = company.nerve * (0.6 + 3 * storm)
  const move = WAVES.reduce((sum, { period, size }, i) => {
    const power = i < FAST ? 1 : nerve
    return sum + power * size * wave(index * 31 + i, time / period)
  }, 0)
  return Math.round(company.base * Math.exp(move) * 100) / 100
}

export function demoQuote(symbol: string, time: number): Quote {
  return {
    price: demoPrice(symbol, time),
    reference: demoPrice(symbol, time - RANGES.day),
    time,
  }
}

export function demoHistory(symbol: string, range: Range, now: number, points = 180): Point[] {
  const step = RANGES[range] / points
  // Fixed moments, so the drawn line slides instead of changing its shape.
  const last = Math.floor(now / step)
  const past = Array.from({ length: points }, (_, i) => (last - points + 1 + i) * step)
  return [...past, now].map((time) => ({ time, price: demoPrice(symbol, time) }))
}
