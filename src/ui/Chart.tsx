import { type KeyboardEvent, type PointerEvent, useId, useState } from 'react'
import { formatClock, formatDay, formatPercent, formatPrice } from '@/format'
import { type Point, RANGES, type Range } from '@/market/types'
import { DEPTHS, distance, type Line } from '@/watch/watch'
import { useHydrated, useWidth } from './hooks'
import { linear, priceLimits, priceTicks, timeTicks } from './scale'

type Props = {
  name: string
  points: Point[]
  range: Range
  now: number
  line: Line | null
  onDraw: (price: number) => void
}

const TOP = 10
const FOOT = 30
const SIDE = 70
/** The thickness of the scale around the chart. */
const EDGE = 6

const cents = (price: number) => Math.round(price * 100) / 100

export function Chart({ name, points, range, now, line, onDraw }: Props) {
  const id = useId()
  const isHydrated = useHydrated()
  const [ref, width] = useWidth<HTMLDivElement>(820)
  const [dragged, setDragged] = useState<number | null>(null)
  const [pointed, setPointed] = useState<Point | null>(null)

  const height = width < 560 ? 320 : 420
  const right = width - SIDE
  const bottom = height - FOOT
  const limits = priceLimits(points, line)
  const x = linear([now - RANGES[range], now], [0, right])
  const y = linear(limits, [bottom, TOP])
  const priceAt = linear([bottom, TOP], limits)

  // A line that moves keeps its side until the person lets it go.
  const shown = line && { ...line, price: dragged ?? line.price }
  const last = points.at(-1)
  const path = points.map(({ time, price }) => `${x(time).toFixed(1)},${y(price).toFixed(1)}`)
  const readout = pointed ?? last

  function point(event: PointerEvent<SVGSVGElement>): void {
    const left = event.clientX - event.currentTarget.getBoundingClientRect().left
    const near = points.reduce<Point | null>(
      (best, item) =>
        !best || Math.abs(x(item.time) - left) < Math.abs(x(best.time) - left) ? item : best,
      null,
    )
    setPointed(near)
  }

  function drag(event: PointerEvent<SVGGElement>): void {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const box = event.currentTarget.ownerSVGElement?.getBoundingClientRect()
    if (!box) return
    const place = Math.min(Math.max(event.clientY - box.top, TOP), bottom)
    setDragged(cents(priceAt(place)))
  }

  function drop(): void {
    if (dragged !== null) onDraw(dragged)
    setDragged(null)
  }

  function press(event: KeyboardEvent): void {
    if (!line) return
    const steps: Record<string, number> = {
      ArrowUp: 1,
      ArrowRight: 1,
      ArrowDown: -1,
      ArrowLeft: -1,
    }
    const large: Record<string, number> = { PageUp: 10, PageDown: -10 }
    const count = steps[event.key] ?? large[event.key]
    if (!count) return
    event.preventDefault()
    onDraw(Math.max(0.01, cents(line.price + count * Math.max(0.01, cents(line.price / 1000)))))
  }

  return (
    <figure className="chart" ref={ref} aria-labelledby={`${id}-name`}>
      <figcaption className="readout" id={`${id}-name`}>
        <span className="hidden">Price of {name}. </span>
        {readout && isHydrated && (
          <>
            {range === 'hour' ? '' : `${formatDay(readout.time)}, `}
            {formatClock(readout.time)}: <strong>{formatPrice(readout.price)}</strong>
            {shown && `, ${formatPercent(distance(shown, readout.price))} from your line`}
          </>
        )}
      </figcaption>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be a drawing */}
      <svg
        role="group"
        aria-label={`Chart of ${name}`}
        viewBox={`0 0 ${width} ${height}`}
        onPointerMove={point}
        onPointerLeave={() => setPointed(null)}
      >
        <clipPath id={`${id}-plot`}>
          <rect y={TOP} width={right} height={bottom - TOP} />
        </clipPath>
        <g clipPath={`url(#${id}-plot)`}>
          <rect className="water" y={TOP} width={right} height={bottom - TOP} />
          {shown && <Coast line={shown} y={y} width={right} bottom={bottom} />}
          {pointed && (
            <line className="crosshair" x1={x(pointed.time)} x2={x(pointed.time)} y2={bottom} />
          )}
          <polyline className="price" points={path.join(' ')} />
          {shown && <CoastNames line={shown} y={y} bottom={bottom} />}
        </g>
        <Edges
          x={x}
          y={y}
          right={right}
          bottom={bottom}
          prices={priceTicks(limits, height / 70)}
          times={isHydrated ? timeTicks(range, now) : []}
          range={range}
          hidePriceAt={shown ? y(shown.price) : null}
        />
        {last && (
          <circle
            className="now"
            data-crossed={(line && line.crossedAt !== null) || undefined}
            cx={x(last.time)}
            cy={y(last.price)}
            r="5"
          />
        )}
        {pointed && <circle className="pointed" cx={x(pointed.time)} cy={y(pointed.price)} r="4" />}
        {shown && (
          <g
            className="line"
            role="slider"
            tabIndex={0}
            aria-label={`Your line for ${name}`}
            aria-orientation="vertical"
            aria-valuemin={cents(limits[0])}
            aria-valuemax={cents(limits[1])}
            aria-valuenow={shown.price}
            aria-valuetext={formatPrice(shown.price)}
            transform={`translate(0 ${y(shown.price).toFixed(1)})`}
            onKeyDown={press}
            onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
            onPointerMove={drag}
            onPointerUp={drop}
            onPointerCancel={() => setDragged(null)}
          >
            <rect className="lineTarget" y="-22" width={width} height="44" />
            <path className="lineStroke" d={`M0 0H${right + 2}`} />
            <path className="lineFlag" d={`M${right} 0l9-13H${width}v26H${right + 9}z`} />
            <path className="lineGrip" d={`M${right + 11} -4v8M${right + 14.5} -4v8`} />
            <text className="linePrice" x={width - 4} y="4.5">
              {shown.price.toFixed(2)}
            </text>
          </g>
        )}
      </svg>
      <details className="table">
        <summary>Read the prices in a table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">Price</th>
            </tr>
          </thead>
          <tbody>
            {isHydrated &&
              sample(points, 12).map(({ time, price }) => (
                <tr key={time}>
                  <td>
                    {range === 'hour' ? '' : `${formatDay(time)}, `}
                    {formatClock(time)}
                  </td>
                  <td>{formatPrice(price)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}

/** Some points at regular steps, from the newest to the oldest. */
function sample(points: Point[], count: number): Point[] {
  const step = Math.max(1, Math.floor(points.length / count))
  return points.toReversed().filter((_, i) => i % step === 0)
}

type CoastProps = { line: Line; y: (price: number) => number; width: number; bottom: number }

/** Where the water changes its depth: the prices at each distance from the line. */
function contours({ line, y }: Pick<CoastProps, 'line' | 'y'>) {
  return DEPTHS.map((part) => ({
    part,
    at: y(line.price / (line.side === 'above' ? 1 + part : 1 - part)),
  }))
}

/** Land beyond the line, and before it the water, bluer as it gets closer. */
function Coast({ line, y, width, bottom }: CoastProps) {
  const isAbove = line.side === 'above'
  const coast = y(line.price)
  const depths = contours({ line, y }).map((contour, depth) => ({ ...contour, depth }))
  return (
    <>
      {depths.toReversed().map(({ part, at, depth }) => (
        <g key={part}>
          <rect
            className="depth"
            data-depth={depth}
            y={Math.min(coast, at)}
            width={width}
            height={Math.abs(at - coast)}
          />
          <line className="contour" x2={width} y1={at} y2={at} />
        </g>
      ))}
      <rect
        className="land"
        y={isAbove ? 0 : coast}
        width={width}
        height={Math.max(0, isAbove ? coast : bottom - coast)}
      />
    </>
  )
}

/** Goes over the price, so that both can be read where they meet. */
function CoastNames({ line, y, bottom }: Omit<CoastProps, 'width'>) {
  const isAbove = line.side === 'above'
  const coast = y(line.price)
  const all = contours({ line, y })
  return (
    <>
      {all.map(({ part, at }, i) => {
        const room = Math.abs(at - (all[i - 1]?.at ?? coast))
        const isInside = at > TOP + 14 && at < bottom - 4
        return (
          room > 18 &&
          isInside && (
            <text
              key={part}
              className="depthName"
              data-depth={i}
              x="8"
              y={at + (isAbove ? -5 : 13)}
            >
              {formatPercent(part)}
            </text>
          )
        )
      })}
      {(isAbove ? coast - TOP : bottom - coast) > 26 && (
        <text className="landName" x="8" y={isAbove ? coast - 9 : coast + 19}>
          Past your line
        </text>
      )}
    </>
  )
}

/** The black and white scale around a nautical chart. Each block is one step of the axis. */
function Edges({
  x,
  y,
  right,
  bottom,
  prices,
  times,
  range,
  hidePriceAt,
}: {
  x: (time: number) => number
  y: (price: number) => number
  right: number
  bottom: number
  prices: number[]
  times: number[]
  range: Range
  hidePriceAt: number | null
}) {
  const step = (prices[1] ?? 0) - (prices[0] ?? 0)
  const rows = [bottom, ...prices.map(y), TOP]
  const columns = [0, ...times.map(x), right]
  return (
    <g className="edges">
      <rect className="edge" x={right} y={TOP} width={EDGE} height={bottom - TOP} />
      <rect className="edge" y={bottom} width={right} height={EDGE} />
      {rows.slice(1).map((end, i) => (
        <rect
          key={end}
          className="block"
          // Counted from zero, so a block keeps its color when the limits move.
          data-odd={Math.round((prices[i] ?? (prices.at(-1) ?? 0) + step) / step) % 2 !== 0}
          x={right}
          y={end}
          width={EDGE}
          height={Math.max(0, (rows[i] ?? end) - end)}
        />
      ))}
      {columns.slice(1).map((end, i) => (
        <rect
          key={end}
          className="block"
          data-odd={i % 2 !== 0}
          x={columns[i]}
          y={bottom}
          width={Math.max(0, end - (columns[i] ?? end))}
          height={EDGE}
        />
      ))}
      {prices
        .filter((price) => hidePriceAt === null || Math.abs(y(price) - hidePriceAt) > 20)
        .map((price) => (
          <text key={price} className="tick" x={right + EDGE + 6} y={y(price) + 4}>
            {price.toFixed(step < 1 ? 2 : 0)}
          </text>
        ))}
      {times
        .filter((time) => x(time) > 24 && x(time) < right - 24)
        .filter((_, i, all) => right / all.length > 62 || i % 2 === 0)
        .map((time) => (
          <text key={time} className="tick middle" x={x(time)} y={bottom + 22}>
            {range === 'week' ? formatDay(time) : formatClock(time)}
          </text>
        ))}
    </g>
  )
}
