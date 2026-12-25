/** What a person can choose in the film. Each choice is part of the name of its files. */
export const SCENES = {
  cabin: 'Cabin',
  control: 'Control',
  ship: 'Ship',
  station: 'Station',
} as const
export const ERAS = { 1979: '1979', 1968: '1968', 1969: '1969', 1984: '1984' } as const
export const CROSSINGS = {
  sun: 'Alarm and sunrise',
  jump: 'Jump to another planet',
  quiet: 'A light that blinks',
} as const
export const MODES = { film: 'Film', work: 'Work' } as const

export type Scene = keyof typeof SCENES
export type Era = `${keyof typeof ERAS}`
export type Crossing = keyof typeof CROSSINGS
export type Mode = keyof typeof MODES
export type Settings = { mode: Mode; scene: Scene; era: Era; crossing: Crossing }

export const FIRST: Settings = { mode: 'film', scene: 'cabin', era: '1979', crossing: 'sun' }
export const COOKIE = 'film'

/** Reads the cookie. A part that it does not know takes its first value. */
export function readSettings(text: string | undefined): Settings {
  const [mode = '', scene = '', era = '', crossing = ''] = (text ?? '').split('.')
  return {
    mode: Object.hasOwn(MODES, mode) ? (mode as Mode) : FIRST.mode,
    scene: Object.hasOwn(SCENES, scene) ? (scene as Scene) : FIRST.scene,
    era: Object.hasOwn(ERAS, era) ? (era as Era) : FIRST.era,
    crossing: Object.hasOwn(CROSSINGS, crossing) ? (crossing as Crossing) : FIRST.crossing,
  }
}

export function writeSettings({ mode, scene, era, crossing }: Settings): string {
  return [mode, scene, era, crossing].join('.')
}
