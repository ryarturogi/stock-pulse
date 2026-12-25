// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Grid, toPicture, toScreen, viewOf } from '@/film/grid'
import { eventAt, stormOf } from '@/film/mood'
import { FIRST, readSettings, writeSettings } from '@/film/settings'
import { DemoDesk } from '@/ui/Markets'

afterEach(cleanup)

describe('settings', () => {
  it('come back from the cookie as they were', () => {
    const chosen = { mode: 'film', scene: 'station', era: '1984', crossing: 'jump' } as const
    expect(readSettings(writeSettings(chosen))).toEqual(chosen)
  })
  it('take the first value for what they do not know', () => {
    expect(readSettings(undefined)).toEqual(FIRST)
    expect(readSettings('work.toString.1979.sun')).toEqual({ ...FIRST, mode: 'work' })
  })
})

describe('the place of a screen in the picture', () => {
  // A screen that turns away from the camera: its right side is smaller.
  const grid: Grid = [
    [
      [0.2, 0.8],
      [0.45, 0.75],
      [0.6, 0.72],
    ],
    [
      [0.2, 0.5],
      [0.45, 0.5],
      [0.6, 0.5],
    ],
    [
      [0.2, 0.2],
      [0.45, 0.25],
      [0.6, 0.28],
    ],
  ]
  it('goes from the bottom to the top and from the left to the right', () => {
    expect(toPicture(grid, 0, 0)).toEqual({ x: 0.2, y: 0.8 })
    expect(toPicture(grid, 1, 1)).toEqual({ x: 0.6, y: 0.28 })
  })
  it('finds the same point on the way back', () => {
    for (const [u, v] of [
      [0.1, 0.9],
      [0.5, 0.5],
      [0.95, 0.12],
    ] as const) {
      const back = toScreen(grid, toPicture(grid, u, v))
      expect(back.u).toBeCloseTo(u, 3)
      expect(back.v).toBeCloseTo(v, 3)
    }
  })
})

describe('the part of the picture that is in sight', () => {
  const corners: Grid = [
    [
      [0.3, 0.7],
      [0.6, 0.7],
    ],
    [
      [0.3, 0.4],
      [0.6, 0.4],
    ],
  ]
  it.each([
    [1440, 750],
    [1600, 1200],
    [390, 390],
    [390, 700],
  ])('has the large screen in a window of %i by %i, without stretching it', (width, height) => {
    const [x, y, w, h] = viewOf(width, height, corners)
    expect(x).toBeGreaterThan(0)
    expect(x).toBeLessThanOrEqual(0.3)
    expect(x + w).toBeGreaterThanOrEqual(0.6)
    expect(y).toBeLessThanOrEqual(0.4)
    expect(y + h).toBeGreaterThanOrEqual(0.7)
    expect(y + h).toBeLessThan(1)
    expect((w * 16) / (h * 9)).toBeCloseTo(width / height)
  })
})

describe('the storm', () => {
  const prices = (step: number) =>
    Array.from({ length: 60 }, (_, i) => ({ time: i, price: 100 * (1 + (i % 2) * step) }))
  it('is calm when the price does not move', () => {
    expect(stormOf(prices(0))).toBe(0)
    expect(stormOf([])).toBe(0)
  })
  it('grows with the steps of the price and stops at 1', () => {
    const [small, large] = [stormOf(prices(0.001)), stormOf(prices(0.002))]
    expect(small).toBeGreaterThan(0)
    expect(large).toBeGreaterThan(small)
    expect(stormOf(prices(0.1))).toBe(1)
  })
})

describe('a crossing', () => {
  const rest = { alarm: 0, sun: 0, jump: 0, flash: 0, planet: 0 }
  it('changes nothing before it happens', () => {
    expect(eventAt('sun', -1)).toEqual(rest)
  })
  it('sounds the alarm and then brings the sun, which leaves again', () => {
    expect(eventAt('sun', 0.25).alarm).toBeGreaterThan(0.5)
    expect(eventAt('sun', 6)).toMatchObject({ alarm: 0, sun: 1 })
    expect(eventAt('sun', 20)).toEqual(rest)
  })
  it('jumps, and arrives at another planet', () => {
    expect(eventAt('jump', 2)).toMatchObject({ jump: 1, planet: 0 })
    expect(eventAt('jump', 5)).toMatchObject({ jump: 0, planet: 1 })
  })
  it('only blinks when it is quiet', () => {
    expect(eventAt('quiet', 1)).toMatchObject({ sun: 0, jump: 0 })
    expect(eventAt('quiet', 1).alarm).toBeCloseTo(0.35)
    expect(eventAt('quiet', 13)).toEqual(rest)
  })
})

describe('the film view', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('AudioContext', undefined)
  })
  const show = () => render(<DemoDesk start={Date.now()} settings={FIRST} hasLive={false} />)

  it('has the same line in a field, and moves it', async () => {
    const user = userEvent.setup()
    show()
    const field = screen.getByLabelText('Your line, in dollars')
    await user.clear(field)
    await user.type(field, '500')
    await user.click(screen.getByRole('button', { name: 'Set' }))
    expect(localStorage.getItem('stockpulse:demo')).toContain('"price":500')
  })
  it('remembers the scene and the era in the cookie', async () => {
    show()
    await userEvent.click(screen.getByRole('radio', { name: 'Station' }))
    await userEvent.click(screen.getByRole('radio', { name: '1984' }))
    expect(document.cookie).toContain('film=film.station.1984.sun')
  })
  it('goes to the work view and back', async () => {
    show()
    await userEvent.click(screen.getByRole('radio', { name: 'Work' }))
    expect(screen.getByLabelText('Watch another company')).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: 'Film' }))
    expect(screen.getByRole('radio', { name: 'Cabin' })).toBeTruthy()
    // Each view has its own switch, and the keyboard continues in the new one.
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Film' }))
  })
  it('leaves no sound behind when a person taps twice before it loads', async () => {
    const made: { close: ReturnType<typeof vi.fn> }[] = []
    class Context {
      close = vi.fn()
      constructor() {
        made.push(this)
      }
    }
    vi.stubGlobal('AudioContext', Context)
    show()
    const button = screen.getByRole('button', { name: 'Sound' })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(made).toHaveLength(1)
    expect(made[0]?.close).toHaveBeenCalledOnce()
  })
  it('turns the sound off again when the browser cannot make it', async () => {
    vi.stubGlobal(
      'AudioContext',
      class {
        close = vi.fn()
      },
    )
    show()
    const button = screen.getByRole('button', { name: 'Sound' })
    fireEvent.click(button)
    expect(button.getAttribute('aria-pressed')).toBe('true')
    await waitFor(() => expect(button.getAttribute('aria-pressed')).toBe('false'))
  })
  it('says that the prices are simulated', () => {
    show()
    expect(screen.getByText('Invented companies, simulated prices')).toBeTruthy()
  })
  it('plays a crossing when a person chooses it', async () => {
    show()
    await userEvent.selectOptions(screen.getByLabelText('When it crosses'), 'jump')
    expect(document.cookie).toContain('.jump')
    await userEvent.click(screen.getByRole('button', { name: 'Play it now' }))
  })
  it('says what to do when the browser cannot draw it', async () => {
    show()
    await waitFor(() => expect(screen.getByText(/The film needs WebGL 2/)).toBeTruthy())
  })
})
