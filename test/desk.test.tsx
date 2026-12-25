// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FIRST } from '@/film/settings'
import { demoPrice } from '@/market/demo'
import { DemoDesk, LiveDesk } from '@/ui/Markets'
import { drawLine, type Watch } from '@/watch/watch'

const KEY = 'stockpulse:demo'
const saved = (): Watch[] => JSON.parse(localStorage.getItem(KEY) ?? '[]')
const start = Date.now()
const work = { ...FIRST, mode: 'work' } as const
const showDemo = () => render(<DemoDesk start={start} settings={work} hasLive={false} />)

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('list', () => {
  it('starts with companies and lines, and says that the prices are simulated', () => {
    showDemo()
    expect(screen.getAllByText('to go')).toHaveLength(5)
    expect(screen.getByText(/prices are simulated/)).toBeTruthy()
  })
  it('adds, shows and removes a company', async () => {
    const user = userEvent.setup()
    showDemo()
    await user.type(screen.getByLabelText('Watch another company'), 'optics')
    await user.click(await screen.findByRole('button', { name: /Lumarro Optics/ }))
    expect(screen.getByRole('heading', { name: /Lumarro Optics/ })).toBeTruthy()
    expect(screen.getByText('Draw a line to know when the price gets there.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Stop watching Lumarro Optics' }))
    expect(saved()).toHaveLength(5)
  })
  it('says when nothing matches', async () => {
    showDemo()
    await userEvent.type(screen.getByLabelText('Watch another company'), 'zzz')
    expect(await screen.findByText('No other company matches “zzz”')).toBeTruthy()
  })
  it('guides an empty list', () => {
    localStorage.setItem(KEY, '[]')
    showDemo()
    expect(screen.getByText(/Your list is empty/)).toBeTruthy()
  })
  it('opens another company', async () => {
    showDemo()
    await userEvent.click(screen.getByRole('button', { name: /^Norvane Air/ }))
    expect(screen.getByRole('heading', { name: /Norvane Air/ })).toBeTruthy()
  })
})

describe('line', () => {
  it('moves from the field, and refuses a price that makes no sense', async () => {
    const user = userEvent.setup()
    showDemo()
    const field = screen.getByLabelText(/Your line, in dollars/)
    await user.clear(field)
    await user.click(screen.getByRole('button', { name: 'Move the line' }))
    expect(screen.getByRole('alert').textContent).toBe('Write a price above zero')
    await user.type(field, '250')
    await user.click(screen.getByRole('button', { name: 'Move the line' }))
    expect(saved()[0]?.line).toEqual({ price: 250, side: 'above', crossedAt: null })
  })
  it('moves with the keyboard', () => {
    showDemo()
    const slider = screen.getByRole('slider')
    const before = Number(slider.getAttribute('aria-valuenow'))
    fireEvent.keyDown(slider, { key: 'PageUp' })
    expect(saved()[0]?.line?.price).toBeGreaterThan(before)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'a' })
    expect(saved()[0]?.line?.price).toBe(
      Number(screen.getByRole('slider').getAttribute('aria-valuenow')),
    )
  })
  it('is erased', async () => {
    showDemo()
    await userEvent.click(screen.getByRole('button', { name: 'Erase' }))
    expect(saved()[0]?.line).toBeNull()
    expect(screen.queryByRole('slider')).toBeNull()
  })
  it('tells when the price crosses it, and can wait again', async () => {
    const price = demoPrice('HLYX', start)
    const line = { ...drawLine(price * 0.8, price), side: 'above' as const }
    localStorage.setItem(KEY, JSON.stringify([{ symbol: 'HLYX', name: 'Halyx Robotics', line }]))
    const showNotification = vi.fn()
    vi.stubGlobal('Notification', { permission: 'granted' })
    vi.stubGlobal(
      'navigator',
      Object.create(navigator, {
        serviceWorker: {
          value: { register: vi.fn(), ready: Promise.resolve({ showNotification }) },
        },
      }),
    )
    showDemo()
    const news = screen.getAllByRole('status')[0] as HTMLElement
    await waitFor(() => expect(news.textContent).toMatch(/Halyx Robotics crossed your line/))
    await waitFor(() => expect(showNotification).toHaveBeenCalledTimes(1))
    await userEvent.click(screen.getByRole('button', { name: 'Watch for it to come back' }))
    expect(saved()[0]?.line).toMatchObject({ side: 'below', crossedAt: null })
  })
})

describe('live market', () => {
  it('shows real quotes, and keeps the last ones when the server fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const answers = [
      Response.json({ AAPL: { price: 210, reference: 200, time: start } }),
      Response.json({ title: 'The live market does not answer' }, { status: 502 }),
    ]
    vi.stubGlobal('fetch', async () => answers.shift() ?? Promise.reject(new TypeError('offline')))
    render(<LiveDesk start={start} settings={work} />)
    expect(screen.getByText('Waiting for the price of Apple.')).toBeTruthy()
    const row = await screen.findByRole('button', { name: /^Apple.*\$210\.00.*up 5\.0%/ })
    expect(within(row).getByText('No line')).toBeTruthy()
    await act(() => vi.advanceTimersByTimeAsync(15_000))
    expect(screen.getByText(/The live market does not answer/)).toBeTruthy()
    await act(() => vi.advanceTimersByTimeAsync(15_000))
    expect(screen.getByText(/You are offline/)).toBeTruthy()
    expect(screen.getAllByText('$210.00').length).toBeGreaterThan(0)
    vi.useRealTimers()
  })
})
