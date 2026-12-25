import { formatClock, formatPercent, formatPrice } from '@/format'
import { type Point, type Quote, RANGES, type Range } from '@/market/types'
import { linear, priceLimits, priceTicks, timeTicks } from '@/ui/scale'
import { distance, type Line, type Watch } from '@/watch/watch'
import type { LOOKS } from './stocks'

type Look = (typeof LOOKS)[keyof typeof LOOKS]
type Box = [number, number, number, number]

/** The canvas has the large screen at the top, and under it a row of small ones. */
export const SHEET = { width: 1536, height: 1152 }
export const MAIN: Box = [0, 0, 1536, 848]
export const SMALL_COUNT = 6
const SMALL = { width: 256, height: 192 }

const CLOCK = { first: 7, width: 192, height: 56 }
const CLOCKS = [
  ['NEW YORK', 'America/New_York'],
  ['LONDON', 'Europe/London'],
  ['TOKYO', 'Asia/Tokyo'],
  ['SYDNEY', 'Australia/Sydney'],
] as const

/** The part of the sheet for the screen `index`, from 0 to 1. Screen 0 is the large one. */
export function placeOf(index: number): Box {
  const small: Box = [(index - 1) * SMALL.width, MAIN[3] + CLOCK.height, SMALL.width, SMALL.height]
  const clock: Box = [(index - CLOCK.first) * CLOCK.width, MAIN[3], CLOCK.width, CLOCK.height]
  const [x, y, width, height] = index === 0 ? MAIN : index < CLOCK.first ? small : clock
  return [x / SHEET.width, y / SHEET.height, width / SHEET.width, height / SHEET.height]
}

/** The room for the plot in the large screen: left, top, right and bottom, from 0 to 1. */
export const PLOT = { left: 0.045, top: 0.235, right: 0.865, bottom: 0.885 }

export type Limits = [bottom: number, top: number]
export type Subject = {
  watch: Watch
  quote: Quote
  points: Point[]
  range: Range
  now: number
  line: Line | null
}

/** The prices at the bottom and at the top of the plot. */
export function limitsOf({ points, line }: Pick<Subject, 'points' | 'line'>): Limits {
  return priceLimits(points, line)
}

function glow(context: CanvasRenderingContext2D, color: string, size: number): void {
  context.strokeStyle = color
  context.fillStyle = color
  context.shadowColor = color
  context.shadowBlur = size
}

export function drawMain(
  context: CanvasRenderingContext2D,
  { watch, quote, points, range, now, line }: Subject,
  limits: Limits,
  look: Look,
  font: string,
  blink: boolean,
  isBare: boolean,
): void {
  const [, , width, height] = MAIN
  context.save()
  context.beginPath()
  context.rect(...MAIN)
  context.clip()
  context.shadowBlur = 0
  context.fillStyle = isBare ? '#000' : look.back
  context.fillRect(...MAIN)

  const left = PLOT.left * width
  const right = PLOT.right * width
  const top = PLOT.top * height
  const bottom = PLOT.bottom * height
  // In space, the prices are at the left, so the curve starts after them.
  const start = isBare ? left + 135 : left
  const x = linear([now - RANGES[range], now], [left, right])
  const y = linear(limits, [bottom, top])

  if (look.rain) drawRain(context, points, Date.now(), look.soft, look.rain, font)

  // The grid
  context.lineWidth = 1.5
  context.globalAlpha = isBare ? 0.16 : 0.3
  glow(context, look.soft, 0)
  context.beginPath()
  const prices = priceTicks(limits, 5)
  const times = timeTicks(range, now)
  for (const price of prices) {
    context.moveTo(left, y(price))
    context.lineTo(right, y(price))
  }
  for (const time of times) {
    context.moveTo(x(time), top)
    context.lineTo(x(time), bottom)
  }
  context.stroke()
  context.globalAlpha = 1
  context.font = `28px ${font}`
  context.textBaseline = 'middle'
  context.textAlign = 'left'
  for (const price of prices) {
    const at = isBare ? y(price) - 20 : y(price)
    if (line && Math.abs(at - y(line.price)) < 42) continue
    context.fillText(price.toFixed(2), isBare ? left : right + 22, at)
  }
  context.textAlign = 'center'
  for (const time of times) {
    if (x(time) > start + 50 && x(time) < right - 30) {
      context.fillText(formatClock(time), x(time), bottom + 38)
    }
  }

  // The name and the price
  context.textAlign = 'left'
  glow(context, look.ink, 10)
  context.font = `40px ${font}`
  context.fillText(watch.name.toUpperCase(), left, 62)
  context.font = `700 78px ${font}`
  context.fillText(formatPrice(quote.price), left, 136)
  const part = (quote.price - quote.reference) / quote.reference
  // In space, the ship is at the right, so all the text is at the left.
  const side = isBare ? left + 460 : width - left
  context.textAlign = isBare ? 'left' : 'right'
  context.font = `34px ${font}`
  context.fillText(`${part < 0 ? '▼' : '▲'} ${formatPercent(Math.abs(part))}`, side, 62)
  if (line) {
    glow(context, look.line, 10)
    const hasCrossed = line.crossedAt !== null
    if (!hasCrossed || blink) {
      const state = hasCrossed
        ? 'LINE CROSSED'
        : `${formatPercent(distance(line, quote.price))} TO LINE`
      context.font = `700 40px ${font}`
      context.fillText(state, side, 130)
    }
  }

  // The line of the person, as a dashed beam with its price
  if (line) {
    glow(context, look.line, 16)
    context.lineWidth = 4
    context.setLineDash([26, 14])
    context.beginPath()
    context.moveTo(left, y(line.price))
    context.lineTo(right + 8, y(line.price))
    context.stroke()
    context.setLineDash([])
    const tag = isBare ? left - 14 : right + 8
    context.shadowBlur = 8
    context.fillRect(tag, y(line.price) - 25, width - right - 24, 50)
    context.shadowBlur = 0
    context.fillStyle = isBare ? '#000' : look.back
    context.font = `700 32px ${font}`
    context.textAlign = 'left'
    context.fillText(line.price.toFixed(2), tag + 14, y(line.price) + 1)
  }

  // The price: a wide, soft beam and a thin one
  context.beginPath()
  context.rect(start, 0, width, height)
  context.clip()
  const path = new Path2D()
  points.forEach(({ time, price }, i) => {
    if (i === 0) path.moveTo(x(time), y(price))
    else path.lineTo(x(time), y(price))
  })
  context.lineJoin = 'round'
  glow(context, look.ink, 22)
  context.globalAlpha = 0.45
  context.lineWidth = 9
  context.stroke(path)
  context.globalAlpha = 1
  context.lineWidth = 3.5
  context.shadowBlur = 8
  context.stroke(path)
  const last = points.at(-1)
  if (last) {
    context.beginPath()
    context.arc(x(last.time), y(last.price), 9, 0, Math.PI * 2)
    context.fill()
  }
  context.restore()
}

/** Digits of the last prices that fall in columns, each at its own speed. */
function drawRain(
  context: CanvasRenderingContext2D,
  points: Point[],
  now: number,
  color: string,
  power: number,
  font: string,
): void {
  const [, , width, height] = MAIN
  const digits = points.map(({ price }) => price.toFixed(2).replace('.', '')).join('')
  const [step, row, tail] = [36, 30, 11]
  context.save()
  context.font = `24px ${font}`
  context.fillStyle = color
  context.textAlign = 'center'
  for (let column = 0; column < width / step; column++) {
    const speed = 2 + ((column * 7) % 5)
    const head = Math.floor((now / 1000) * speed + column * 13.7) % (Math.ceil(height / row) + tail)
    for (let i = 0; i < tail; i++) {
      context.globalAlpha = power * (1 - i / tail) ** 1.6
      const digit = digits[(column * 31 + (head - i) * 7 + digits.length) % digits.length]
      if (digit) context.fillText(digit, (column + 0.5) * step, (head - i) * row)
    }
  }
  context.restore()
}

/** A small screen: the name, the price and the last hour of another company. */
export function drawSmall(
  context: CanvasRenderingContext2D,
  index: number,
  { watch, quote, points, line }: Omit<Subject, 'range' | 'now'>,
  look: Look,
  font: string,
): void {
  const { width, height } = SMALL
  const left = (index - 1) * width
  context.save()
  context.translate(left, MAIN[3] + CLOCK.height)
  context.beginPath()
  context.rect(0, 0, width, height)
  context.clip()
  context.shadowBlur = 0
  context.fillStyle = look.back
  context.fillRect(0, 0, width, height)
  glow(context, look.ink, 3)
  context.textBaseline = 'middle'
  context.font = `27px ${font}`
  context.fillText(watch.symbol, 20, 32)
  context.textAlign = 'right'
  context.font = `25px ${font}`
  context.fillText(quote.price.toFixed(2), width - 20, 32)
  const [low, high] = limitsOf({ points, line })
  const y = linear([low, high], [height - 24, 60])
  const x = linear([0, Math.max(1, points.length - 1)], [18, width - 18])
  context.lineWidth = 2.5
  context.beginPath()
  points.forEach(({ price }, i) => {
    if (i === 0) context.moveTo(x(i), y(price))
    else context.lineTo(x(i), y(price))
  })
  context.stroke()
  if (line) {
    glow(context, look.line, 6)
    context.setLineDash([9, 6])
    context.beginPath()
    context.moveTo(18, y(line.price))
    context.lineTo(width - 18, y(line.price))
    context.stroke()
  }
  context.restore()
}

/** The time in the cities of four large markets. */
export function drawClocks(
  context: CanvasRenderingContext2D,
  now: number,
  look: Look,
  font: string,
): void {
  context.save()
  context.translate(0, MAIN[3])
  context.fillStyle = look.back
  context.fillRect(0, 0, CLOCKS.length * CLOCK.width, CLOCK.height)
  context.textBaseline = 'middle'
  CLOCKS.forEach(([city, timeZone], i) => {
    const time = new Date(now).toLocaleTimeString('en-GB', { timeZone, timeStyle: 'short' })
    glow(context, look.soft, 0)
    context.textAlign = 'left'
    context.font = `15px ${font}`
    context.fillText(city, i * CLOCK.width + 9, 30)
    glow(context, look.line, 4)
    context.textAlign = 'right'
    context.font = `26px ${font}`
    context.fillText(time, (i + 1) * CLOCK.width - 8, 30)
  })
  context.restore()
}

/** The rows of a picture tube. The small screens are too small to show them. */
export function drawRows(context: CanvasRenderingContext2D, power: number): void {
  context.save()
  context.fillStyle = `rgb(0 0 0 / ${power})`
  for (let y = 0; y < MAIN[3]; y += 5) context.fillRect(0, y, SHEET.width, 2)
  context.restore()
}
