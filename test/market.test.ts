import { describe, expect, it, vi } from 'vitest'
import { createCache, TooManyCalls } from '@/market/cache'
import { DEMO_COMPANIES, demoHistory, demoPrice, demoQuote } from '@/market/demo'
import { readCompanies, readQuote } from '@/market/finnhub'
import { RANGES } from '@/market/types'

const NOW = Date.UTC(2027, 0, 15, 12)

describe('demo market', () => {
  it('gives the same price for the same moment', () => {
    expect(demoPrice('HLYX', NOW)).toBe(demoPrice('HLYX', NOW))
    expect(demoQuote('HLYX', NOW).reference).toBe(demoPrice('HLYX', NOW - RANGES.day))
  })
  it.each(DEMO_COMPANIES)('keeps $symbol moving, near its base price', ({ symbol, base }) => {
    const prices = demoHistory(symbol, 'week', NOW, 500).map(({ price }) => price)
    expect(Math.min(...prices)).toBeGreaterThan(base * 0.9)
    expect(Math.max(...prices)).toBeLessThan(base * 1.1)
    expect(new Set(prices).size).toBeGreaterThan(100)
  })
  it('has no jumps', () => {
    for (let time = NOW; time < NOW + 600_000; time += 2_000) {
      const change = demoPrice('OSMR', time + 2_000) / demoPrice('OSMR', time) - 1
      expect(Math.abs(change)).toBeLessThan(0.002)
    }
  })
  it('ends the history now, and does not change the past', () => {
    const before = demoHistory('NRVN', 'hour', NOW)
    const after = demoHistory('NRVN', 'hour', NOW + 25_000)
    expect(before.at(-1)).toEqual({ time: NOW, price: demoPrice('NRVN', NOW) })
    expect(after).toContainEqual(before[100])
  })
  it('refuses other companies', () => {
    expect(() => demoPrice('AAPL', NOW)).toThrow('AAPL is not in the demo market')
  })
})

describe('Finnhub answers', () => {
  it('reads a quote, and knows an unknown symbol', () => {
    expect(readQuote({ c: 10, pc: 9, t: 1_700_000_000 })).toEqual({
      price: 10,
      reference: 9,
      time: 1_700_000_000_000,
    })
    expect(readQuote({ c: 0, pc: 0, t: 0 })).toBeNull()
    expect(() => readQuote({ error: 'limit' })).toThrow('unknown format')
  })
  it('keeps only the symbols it can ask for later', () => {
    const result = [
      { symbol: 'AAPL', description: 'APPLE INC' },
      { symbol: '../x', description: 'Trouble' },
      { symbol: 'NONAME' },
    ]
    expect(readCompanies({ result })).toEqual([{ symbol: 'AAPL', name: 'APPLE INC' }])
    expect(() => readCompanies({})).toThrow('unknown format')
  })
})

describe('cache', () => {
  it('shares one call until the answer is old', async () => {
    vi.useFakeTimers({ now: NOW })
    const load = vi.fn(async () => 'answer')
    const cache = createCache({ callsPerMinute: 5 })
    await Promise.all([cache.get('a', 1_000, load), cache.get('a', 1_000, load)])
    expect(load).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1_001)
    await cache.get('a', 1_000, load)
    expect(load).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })
  it('stops at the limit, and opens again after a minute', async () => {
    vi.useFakeTimers({ now: NOW })
    const cache = createCache({ callsPerMinute: 1 })
    await cache.get('a', 1_000, async () => 1)
    await expect(cache.get('b', 1_000, async () => 2)).rejects.toThrow(TooManyCalls)
    vi.advanceTimersByTime(60_001)
    await expect(cache.get('b', 1_000, async () => 2)).resolves.toBe(2)
    vi.useRealTimers()
  })
  it('forgets a failure', async () => {
    const cache = createCache({ callsPerMinute: 5 })
    await expect(cache.get('a', 9_000, () => Promise.reject(new Error('no')))).rejects.toThrow('no')
    await expect(cache.get('a', 9_000, async () => 'yes')).resolves.toBe('yes')
  })
})
