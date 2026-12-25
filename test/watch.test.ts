import { describe, expect, it } from 'vitest'
import { linear, priceLimits, priceTicks, timeTicks } from '@/ui/scale'
import { checkLine, depth, distance, drawLine, readWatches, type Watch } from '@/watch/watch'

const watch = (line: Watch['line']): Watch => ({ symbol: 'HLYX', name: 'Halyx', line })

describe('line', () => {
  it.each([
    { line: 110, price: 100, before: 109.99, reached: 110 },
    { line: 90, price: 100, before: 90.01, reached: 90 },
  ])('is crossed at $line, coming from $price', ({ line, price, before, reached }) => {
    const waiting = watch(drawLine(line, price))
    expect(checkLine(waiting, before, 5)).toBe(waiting)
    expect(checkLine(waiting, reached, 5).line?.crossedAt).toBe(5)
  })
  it('is crossed only once', () => {
    const crossed = checkLine(watch(drawLine(110, 100)), 111, 5)
    expect(checkLine(crossed, 120, 9)).toBe(crossed)
  })
  it('can wait for the price to come back', () => {
    const back = watch(drawLine(110, 115))
    expect(back.line?.side).toBe('below')
    expect(checkLine(back, 109, 9).line?.crossedAt).toBe(9)
  })
  it('does nothing without a line', () => {
    const free = watch(null)
    expect(checkLine(free, 1, 1)).toBe(free)
  })
  it('measures the distance and its depth', () => {
    expect(distance(drawLine(102, 100), 100)).toBeCloseTo(0.02)
    expect([0.004, 0.005, 0.02, 0.03].map(depth)).toEqual([0, 1, 2, 3])
  })
})

describe('saved list', () => {
  it('comes back as it was', () => {
    const list = [watch(drawLine(110, 100)), watch(null)]
    expect(readWatches(JSON.stringify(list))).toEqual(list)
  })
  it.each([null, '{', '7', '"text"'])('is not there when the text is %j', (text) => {
    expect(readWatches(text)).toBeNull()
  })
  it('drops what it does not understand', () => {
    const good = watch(null)
    const bad = [
      null,
      { ...good, symbol: '<b>' },
      { ...good, name: 1 },
      { symbol: 'A', name: 'A' },
      { ...good, line: { price: -1, side: 'above', crossedAt: null } },
      { ...good, line: { price: 1, side: 'left', crossedAt: null } },
    ]
    expect(readWatches(JSON.stringify([...bad, good]))).toEqual([good])
  })
})

describe('scales', () => {
  it('turn values into positions', () => {
    expect(linear([10, 20], [100, 0])(15)).toBe(50)
  })
  it('leave room around the points and the line', () => {
    const [low, high] = priceLimits([{ time: 0, price: 100 }], drawLine(110, 100))
    expect(low).toBeLessThan(100)
    expect(high).toBeGreaterThan(110)
  })
  it('have round prices', () => {
    expect(priceTicks([98.3, 104.9], 4)).toEqual([100, 102, 104])
    expect(priceTicks([1.02, 1.09], 4).map((n) => n.toFixed(2))).toEqual([
      '1.02',
      '1.04',
      '1.06',
      '1.08',
    ])
  })
  it('have round times, all of them inside', () => {
    const now = Date.UTC(2027, 0, 15, 12, 7)
    const times = timeTicks('hour', now)
    expect(times).toHaveLength(6)
    expect(times.every((time) => time % 600_000 === 0 && time <= now)).toBe(true)
  })
})
