import type { Point } from '@/market/types'
import type { Crossing } from './settings'

/** How nervous a price is, from 0 (calm) to 1 (a storm): the size of its steps in the last hour. */
export function stormOf(points: Point[]): number {
  if (points.length < 3) return 0
  const steps = points.slice(1).map(({ price }, i) => Math.log(price / (points[i]?.price ?? price)))
  const spread = Math.sqrt(steps.reduce((sum, step) => sum + step * step, 0) / steps.length)
  // Over one hour, whatever the time between two points.
  const hour = spread * Math.sqrt(steps.length)
  return Math.min(1, Math.max(0, (hour - 0.003) / 0.022))
}

export type Event = { alarm: number; sun: number; jump: number; flash: number; planet: number }
const REST: Event = { alarm: 0, sun: 0, jump: 0, flash: 0, planet: 0 }

const ease = (from: number, to: number, value: number) => {
  const part = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return part * part * (3 - 2 * part)
}

export const JUMP_SECONDS = 3.4

/**
 * What a crossing does to the light, `seconds` after it happened.
 * `planet` counts the planets that the ship has left behind.
 */
export function eventAt(crossing: Crossing, seconds: number): Event {
  if (seconds < 0) return REST
  if (crossing === 'quiet') {
    return { ...REST, alarm: seconds < 12 ? 0.35 * (0.5 - 0.5 * Math.cos(seconds * Math.PI)) : 0 }
  }
  if (crossing === 'jump') {
    return {
      ...REST,
      alarm: seconds < 0.8 ? 0.7 : 0,
      jump: ease(0.5, 1.6, seconds) * (1 - ease(2.6, 2.9, seconds)),
      flash: 1.6 * Math.exp(-(((seconds - 2.7) / 0.16) ** 2)),
      planet: seconds > 2.7 ? 1 : 0,
    }
  }
  // The alarm turns for a moment, and then the sun comes up and leaves slowly.
  const turn = Math.max(0, Math.sin(seconds * Math.PI * 2.2)) ** 2
  return {
    ...REST,
    alarm: turn * (1 - ease(1.6, 2.4, seconds)),
    sun: ease(1.1, 4.2, seconds) * (1 - ease(9, 16, seconds)),
  }
}
