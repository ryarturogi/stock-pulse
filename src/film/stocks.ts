import type { Era, Scene } from './settings'
import type { Stock } from './stage'

type Look = Stock & {
  /** The power of the room light, and of the small lamps. */
  key: number
  practical: number
  screens: number
  /** The colors of the drawings on the screens. */
  ink: string
  soft: string
  line: string
  back: string
  /** The color that the screens throw on the room. */
  spill: [number, number, number]
  /** How much the picture tube shows its rows. */
  rows: number
  /** How bright the digits that fall behind the chart are. */
  rain?: number
}

/** Each era has its film stock, its lamps and its picture tubes. */
export const LOOKS: Record<Era, Look> = {
  1979: {
    exposure: 1.5,
    grain: 0.062,
    fringe: 0.007,
    contrast: 0.35,
    saturation: 0.94,
    shadows: [0.0, 0.016, 0.022],
    lights: [1.05, 1.0, 0.9],
    sunColor: [1, 0.72, 0.42],
    picture: 1.7,
    key: 1,
    practical: 1,
    screens: 0.55,
    ink: '#8dffab',
    soft: '#3fae62',
    line: '#ffb14a',
    back: '#04140a',
    spill: [0.22, 1, 0.38],
    rows: 0.42,
  },
  1968: {
    exposure: 1.25,
    grain: 0.05,
    fringe: 0.006,
    contrast: 0.25,
    saturation: 0.98,
    shadows: [0.0, 0.004, 0.014],
    lights: [1.0, 1.0, 1.0],
    sunColor: [1, 0.96, 0.9],
    picture: 1.6,
    key: 0.42,
    practical: 1,
    screens: 0.5,
    ink: '#f1f6ff',
    soft: '#93a9cc',
    line: '#ff4a38',
    back: '#0a1a3c',
    spill: [0.5, 0.7, 1],
    rows: 0.12,
  },
  1969: {
    exposure: 1.45,
    grain: 0.1,
    fringe: 0.014,
    contrast: 0.2,
    saturation: 0.72,
    shadows: [0.02, 0.018, 0.034],
    lights: [1.06, 1.0, 0.86],
    sunColor: [1, 0.9, 0.7],
    picture: 1.6,
    key: 1.35,
    practical: 1,
    screens: 0.5,
    ink: '#eaffd2',
    soft: '#9db585',
    line: '#ffd257',
    back: '#0d150c',
    spill: [0.75, 1, 0.6],
    rows: 0.3,
  },
  1984: {
    exposure: 1.6,
    grain: 0.075,
    fringe: 0.013,
    contrast: 0.4,
    saturation: 1.12,
    shadows: [0.016, 0.0, 0.034],
    lights: [1.0, 0.96, 1.06],
    sunColor: [1, 0.4, 0.75],
    picture: 1.8,
    key: 1.7,
    practical: 1,
    screens: 0.6,
    ink: '#7be9ff',
    soft: '#2f93bd',
    line: '#ff5cae',
    back: '#070a24',
    spill: [0.12, 0.75, 1],
    rows: 0.32,
    rain: 0.5,
  },
}

/** Where the planet is in each scene: x, y and size. */
export const SKIES: Record<Scene, [number, number, number]> = {
  cabin: [0.62, 0.16, 1.05],
  control: [0.5, 0.5, 1],
  ship: [0.86, 0.3, 1.65],
  station: [0.3, 0.9, 2.3],
}

/** The power of the main light in each scene. */
export const ROOMS: Record<Scene, number> = { cabin: 1.15, control: 2.4, ship: 1.1, station: 1 }
