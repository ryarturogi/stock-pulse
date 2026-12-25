'use client'

import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react'
import type { Point } from '@/market/types'
import { linear } from '@/ui/scale'
import type { Watch } from '@/watch/watch'
import {
  drawClocks,
  drawMain,
  drawRows,
  drawSmall,
  limitsOf,
  PLOT,
  placeOf,
  SHEET,
  SMALL_COUNT,
  type Subject,
} from './drawing'
import { type Grid, toPicture, toScreen, type View, viewOf } from './grid'
import { eventAt, stormOf } from './mood'
import { type Crossing, ERAS, type Era, type Settings } from './settings'
import { type Bay, type Lever, type Screen, Stage } from './stage'
import { LOOKS, ROOMS, SKIES } from './stocks'

type Props = {
  settings: Settings
  subject: Subject
  others: { watch: Watch; quote: Subject['quote']; points: Point[] }[]
  /** For each company, how close it is to its line, from 0 to 1. */
  closeness: number[]
  /** How many times a price crossed a line. */
  crossed: number
  onDraw: (price: number) => void
  onFail: (problem: string) => void
}

const FRAMES = 24
const cents = (price: number) => Math.round(price * 100) / 100
const smooth = (value: number, goal: number, part: number) => value + (goal - value) * part

/** Reads the last props from the drawing loop without starting it again. */
function useLatest<T>(value: T) {
  const ref = useRef(value)
  useEffect(() => {
    ref.current = value
  })
  return ref
}

export default function Cinema(props: Props) {
  const { settings, subject } = props
  const { scene, era } = settings
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const handle = useRef<HTMLDivElement>(null)
  const latest = useLatest(props)
  const dragged = useRef<number | null>(null)
  const place = useRef<{ grid: Grid; view: View } | null>(null)
  const [price, setPrice] = useState<number | null>(null)
  const [losses, setLosses] = useState(0)
  const name = `${scene}-${era}`

  // The stage lives as long as the film is on the page, with a canvas of its own:
  // a canvas that gave its memory back cannot draw again.
  const stage = useRef<Stage | null>(null)
  useEffect(() => {
    const node = document.createElement('canvas')
    node.ariaHidden = 'true'
    root.current?.prepend(node)
    canvas.current = node
    try {
      stage.current = new Stage(node)
    } catch (error) {
      latest.current.onFail(String(error))
    }
    // Phones take the memory back from a page that is behind. It starts again when it is in front.
    const renew = () => {
      if (document.hidden) return
      if (losses < 3) setLosses(losses + 1)
      else latest.current.onFail('The browser took the memory of the film back')
    }
    const lose = () => {
      document.addEventListener('visibilitychange', renew)
      renew()
    }
    node.addEventListener('webglcontextlost', lose)
    return () => {
      node.removeEventListener('webglcontextlost', lose)
      document.removeEventListener('visibilitychange', renew)
      stage.current?.close()
      stage.current = null
      node.remove()
    }
  }, [latest, losses])

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new canvas needs its scene again
  useEffect(() => {
    const here = stage.current
    const node = canvas.current
    if (!here || !node) return
    const control = new AbortController()
    let request = 0
    const width = node.clientWidth * devicePixelRatio > 1100 ? 2048 : 1024
    const sheet = document.createElement('canvas')
    sheet.width = SHEET.width
    sheet.height = SHEET.height
    const pen = sheet.getContext('2d', { alpha: false })
    const font = getComputedStyle(node).fontFamily
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
    const look = isStill ? { ...LOOKS[era], rain: 0 } : LOOKS[era]

    async function start(): Promise<void> {
      if (!here || !node || !pen) return
      const response = await fetch(`/film/${name}/screens.json`, { signal: control.signal })
      if (!response.ok) throw new Error(`${name} answered ${response.status}`)
      const screens: (Screen | Bay | Lever)[] = await response.json()
      const lever = screens.find((item): item is Lever => 'lever' in item)
      await Promise.all([
        here.load(scene, era, width, lever, control.signal),
        here.loadSky(era, width, control.signal),
      ])
      const flat = screens.filter((item): item is Screen => 'grid' in item)
      const bays = screens.filter((item): item is Bay => 'bay' in item)
      here.setScreens(
        flat,
        flat.map(({ index }) => placeOf(index)),
      )
      const main = flat.find(({ index }) => index === 0)
      if (!main) throw new Error('The scene has no large screen')
      let [last, number, storm, drawn] = [0, 0, 0, 0]
      let planet = 0
      let [sharpness, pace] = [1, 1000 / FRAMES]
      let isSlow = false
      let crossing = { count: latest.current.crossed, started: -1e9, hasLanded: true }
      const eye: [number, number] = [0, 0]
      let ship = 0

      const loop = (time: number) => {
        request = requestAnimationFrame(loop)
        const isDragging = dragged.current !== null
        const gap = isSlow ? (isDragging ? 250 : 1000) : isDragging ? 0 : 1000 / FRAMES
        if (time - last < gap - 4) return
        // A slow computer gets fewer points first. Without a graphics card that is not
        // enough, so it gets a picture every second, and the page keeps answering.
        if (number > 2 && !isSlow) {
          pace = smooth(pace, Math.min(time - last, 500), 0.12)
          if (pace > 62) {
            if (sharpness > 0.7) sharpness *= 0.8
            else isSlow = true
            pace = 1000 / FRAMES
          }
        }
        last = time
        number++
        const { subject, others, closeness, crossed, settings } = latest.current
        const now = time / 1000

        // Size
        const ratio =
          Math.min(devicePixelRatio, 2) *
          Math.min(1, 1900 / (node.clientWidth * Math.min(devicePixelRatio, 2)))
        const [w, h] = [
          Math.round(node.clientWidth * ratio * sharpness),
          Math.round(node.clientHeight * ratio * sharpness),
        ]
        if (node.width !== w || node.height !== h) {
          node.width = w
          node.height = h
        }
        const view = viewOf(w, h, main.grid)
        place.current = { grid: main.grid, view }

        // The line under the finger, before it is saved
        const line =
          subject.line && dragged.current !== null
            ? { ...subject.line, price: dragged.current }
            : subject.line
        const live = { ...subject, line }
        // The scale waits for the end of the drag, so the line stays under the finger.
        const limits = limitsOf(subject)
        if (isDragging || number === 1 || now - drawn > 0.4) {
          drawn = now
          pen.fillStyle = '#000'
          pen.fillRect(0, 0, SHEET.width, SHEET.height)
          drawMain(
            pen,
            live,
            limits,
            look,
            font,
            isStill || Math.floor(now * 1.25) % 2 === 0,
            Boolean(main.floats),
          )
          others.slice(0, SMALL_COUNT).forEach((other, i) => {
            drawSmall(pen, i + 1, { ...other, line: other.watch.line }, look, font)
          })
          if (scene === 'control') drawClocks(pen, subject.now, look, font)
          drawRows(pen, main.floats ? 0 : look.rows)
          here.setDrawing(sheet)
        }
        const height = (value: number) => linear(limits, [1 - PLOT.bottom, 1 - PLOT.top])(value)
        put(handle.current, main.grid, view, line ? height(line.price) : null)

        // The light of this moment
        // With fewer pictures, each one goes further.
        const haste = isSlow ? 12 : 1
        storm = smooth(storm, stormOf(subject.points), 0.04 * haste)
        if (crossed !== crossing.count) {
          crossing = { count: crossed, started: now, hasLanded: false }
        }
        const kind: Crossing = isStill ? 'quiet' : settings.crossing
        const event = eventAt(kind, now - crossing.started)
        if (event.planet && !crossing.hasLanded) {
          crossing.hasLanded = true
          planet++
          const eras = Object.keys(ERAS) as Era[]
          const next = eras[(eras.indexOf(era) + planet) % eras.length] ?? era
          here.loadSky(next, width, control.signal).catch(() => {})
        }

        const wave = (speed: number, seed: number) =>
          isStill ? 0 : Math.sin(now * speed + seed) * Math.sin(now * speed * 0.63 + seed * 2.1)
        const shake = 0.0016 + storm * 0.006 + event.jump * 0.012
        eye[0] = wave(0.32, 1) * 0.008 + wave(9.1, 2) * shake * 0.3
        eye[1] = wave(0.27, 4) * 0.005 + wave(8.3, 5) * shake * 0.3
        // Slower than three times a second and never dark, for people with photosensitive epilepsy.
        const flicker = isStill ? 1 : Math.max(0.6, 1 - storm * Math.max(0, wave(7, 3)))
        const flare = isStill ? 0 : storm * Math.max(0, wave(0.9, 9)) ** 2
        const [skyX, skyY, size] = SKIES[scene]
        const price = height(subject.quote.price)
        const edge = toPicture(main.grid, 0.86, price)
        const rest = toPicture(main.grid, 0.86, 0.5)
        ship = smooth(ship, main.floats ? edge.y - rest.y : 0, isDragging ? 0.3 : 0.06 * haste)
        const shore =
          main.floats && line ? toPicture(main.grid, 0.86, height(line.price)).y - rest.y : 0
        here.draw(
          {
            time: isStill ? 0 : now,
            number: isStill ? 1 : number,
            view,
            eye,
            body: [0, ship],
            key: look.key * ROOMS[scene] * (1 - storm * 0.62) * flicker,
            practical: look.practical * (0.75 + 0.25 * flicker),
            screens: look.screens * (0.85 + 0.3 * flicker) * (1 + storm * 0.6),
            // In space nothing stops the red light, and a white hull would look red.
            alarm: event.alarm + storm * (scene === 'cabin' || scene === 'control' ? 0.05 : 0.008),
            sun: event.sun + flare * 0.25,
            sunrise: Math.min(1, event.sun + flare * 0.35),
            sky: [
              skyX + eye[0],
              skyY + shore * 0.6 + (isStill ? 0 : Math.sin(now * 0.021) * 0.012),
              size,
              isStill ? 0 : now * 0.0006,
            ],
            skyPower: 0.7 - storm * 0.3,
            spill: look.spill,
            bays: bays.length > 0 ? baysOf(bays, closeness) : null,
            lever: line ? height(line.price) : 0.5,
            jump: event.jump,
            flash: event.flash,
            noisy: isStill
              ? 0
              : Math.max(0, storm - 0.45) * Math.max(0, wave(1.7, 11)) + event.jump * 0.3,
          },
          look,
          Boolean(main.floats),
        )
        if (number === 2) node.dataset.ready = ''
      }
      request = requestAnimationFrame(loop)
    }

    start().catch((error: unknown) => {
      if (!control.signal.aborted) latest.current.onFail(String(error))
    })
    return () => {
      control.abort()
      cancelAnimationFrame(request)
    }
  }, [scene, era, name, latest, losses])

  function priceUnder(event: PointerEvent): number | null {
    const box = canvas.current?.getBoundingClientRect()
    if (!box || !place.current) return null
    const { grid, view } = place.current
    const x = view[0] + ((event.clientX - box.left) / box.width) * view[2]
    const y = view[1] + ((event.clientY - box.top) / box.height) * view[3]
    const { v } = toScreen(grid, { x, y })
    const limits = limitsOf(subject)
    const part = Math.min(Math.max(v, 1 - PLOT.bottom), 1 - PLOT.top)
    return Math.max(0.01, cents(linear([1 - PLOT.bottom, 1 - PLOT.top], limits)(part)))
  }

  function drag(event: PointerEvent<HTMLDivElement>): void {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    dragged.current = priceUnder(event)
    setPrice(dragged.current)
  }

  function drop(): void {
    if (dragged.current !== null) props.onDraw(dragged.current)
    dragged.current = null
    setPrice(null)
  }

  function press(event: KeyboardEvent): void {
    if (!subject.line) return
    const steps: Record<string, number> = {
      ArrowUp: 1,
      ArrowRight: 1,
      ArrowDown: -1,
      ArrowLeft: -1,
      PageUp: 10,
      PageDown: -10,
    }
    const count = steps[event.key]
    if (!count) return
    event.preventDefault()
    const { price } = subject.line
    props.onDraw(Math.max(0.01, cents(price + count * Math.max(0.01, cents(price / 1000)))))
  }

  const limits = limitsOf(subject)
  const value = price ?? subject.line?.price
  return (
    <div className="cinema" ref={root}>
      {value !== undefined && (
        <div
          ref={handle}
          className="beam"
          role="slider"
          tabIndex={0}
          aria-label={`Your line for ${subject.watch.name}`}
          aria-orientation="vertical"
          aria-valuemin={cents(limits[0])}
          aria-valuemax={cents(limits[1])}
          aria-valuenow={value}
          aria-valuetext={`$${value.toFixed(2)}`}
          onKeyDown={press}
          onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
          onPointerMove={drag}
          onPointerUp={drop}
          onPointerCancel={() => {
            dragged.current = null
            setPrice(null)
          }}
        />
      )}
    </div>
  )
}

/** Puts the handle over the line that the scene shows. */
function put(node: HTMLElement | null, grid: Grid, view: View, v: number | null): void {
  if (!node || v === null) return
  const [start, end] = [toPicture(grid, PLOT.left, v), toPicture(grid, 0.985, v)]
  const x = (value: number) => ((value - view[0]) / view[2]) * 100
  const y = (value: number) => ((value - view[1]) / view[3]) * 100
  node.style.left = `${x(start.x)}%`
  node.style.width = `${x(end.x) - x(start.x)}%`
  node.style.top = `${(y(start.y) + y(end.y)) / 2}%`
}

function baysOf(bays: Bay[], closeness: number[]): number[] {
  return Array.from({ length: 12 }, (_, i) => {
    const [x, y] = bays[i]?.point ?? [-9, -9]
    const near = closeness[i]
    return [x, y, near === undefined ? 0 : 0.3 + near * 3, 0]
  }).flat()
}
