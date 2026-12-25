'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Settings } from '@/film/settings'
import { DEMO_COMPANIES, demoHistory, demoPrice, demoQuote } from '@/market/demo'
import { type Company, type Point, type Quote, RANGES } from '@/market/types'
import { useSavedWatches } from '@/watch/storage'
import { drawLine, type Watch } from '@/watch/watch'
import { Desk } from './Desk'

/** Starts with lines at several distances, to show at once what the app does. */
const DEMO_START = [
  { symbol: 'HLYX', move: 0.004 },
  { symbol: 'NRVN', move: -0.011 },
  { symbol: 'OSMR', move: 0.024 },
  { symbol: 'BRKV', move: -0.006 },
  { symbol: 'TRLN', move: 0.045 },
] as const

function demoWatches(start: number): Watch[] {
  return DEMO_START.map(({ symbol, move }) => {
    const price = demoPrice(symbol, start)
    const name = DEMO_COMPANIES.find((company) => company.symbol === symbol)?.name ?? symbol
    return { symbol, name, line: drawLine(Math.round(price * (1 + move) * 100) / 100, price) }
  })
}

async function searchDemo(text: string): Promise<Company[]> {
  const query = text.toLowerCase()
  return DEMO_COMPANIES.filter(({ symbol, name }) =>
    `${symbol} ${name}`.toLowerCase().includes(query),
  )
}

type Props = { start: number; settings: Settings }

export function DemoDesk({ start, settings, hasLive }: Props & { hasLive: boolean }) {
  const [now, setNow] = useState(start)
  useEffect(() => {
    const update = () => setNow(Date.now())
    update()
    const timer = setInterval(update, 2_000)
    return () => clearInterval(timer)
  }, [])

  const saved = useSavedWatches('stockpulse:demo')
  const first = useMemo(() => demoWatches(start), [start])
  // A list saved by an older version can name a company that is gone.
  const watches = useMemo(
    () =>
      saved?.filter((watch) => DEMO_COMPANIES.some(({ symbol }) => symbol === watch.symbol)) ??
      first,
    [saved, first],
  )
  const quotes = useMemo(
    () => Object.fromEntries(watches.map(({ symbol }) => [symbol, demoQuote(symbol, now)])),
    [watches, now],
  )
  return (
    <Desk
      settings={settings}
      market="demo"
      hasLive={hasLive}
      now={now}
      storageKey="stockpulse:demo"
      watches={watches}
      quotes={quotes}
      ranges={['hour', 'day', 'week']}
      history={(symbol, range) => demoHistory(symbol, range, now)}
      search={searchDemo}
      since="in 24 hours"
    />
  )
}

const LIVE_START: Watch[] = [
  { symbol: 'AAPL', name: 'Apple', line: null },
  { symbol: 'MSFT', name: 'Microsoft', line: null },
  { symbol: 'NVDA', name: 'NVIDIA', line: null },
  { symbol: 'GOOGL', name: 'Alphabet', line: null },
]

async function searchLive(text: string, signal: AbortSignal): Promise<Company[]> {
  const response = await fetch(`/api/search?${new URLSearchParams({ q: text })}`, { signal })
  if (!response.ok) throw new Error((await response.json()).title)
  return response.json()
}

export function LiveDesk({ start, settings }: Props) {
  const watches = useSavedWatches('stockpulse:live') ?? LIVE_START
  const { now, quotes, seen, problem } = useLiveQuotes(watches, start)
  return (
    <Desk
      settings={settings}
      market="live"
      hasLive
      now={now}
      storageKey="stockpulse:live"
      watches={watches}
      quotes={quotes}
      ranges={['hour']}
      history={(symbol) => seen[symbol] ?? []}
      search={searchLive}
      since="since the last close"
      problem={problem}
    />
  )
}

type Live = {
  now: number
  quotes: Record<string, Quote>
  seen: Record<string, Point[]>
  problem?: string
}

function useLiveQuotes(watches: Watch[], start: number): Live {
  const [live, setLive] = useState<Live>({ now: start, quotes: {}, seen: {} })
  const symbols = watches
    .map(({ symbol }) => symbol)
    .sort()
    .join()

  const load = useCallback(
    async (signal: AbortSignal) => {
      if (symbols === '') return
      try {
        const response = await fetch(`/api/quotes?${new URLSearchParams({ symbols })}`, { signal })
        if (!response.ok) throw new Error((await response.json()).title)
        const quotes: Record<string, Quote> = await response.json()
        const now = Date.now()
        setLive((old) => ({
          now,
          quotes: { ...old.quotes, ...quotes },
          seen: {
            ...old.seen,
            ...Object.fromEntries(
              Object.entries(quotes).map(([symbol, { price }]) => [
                symbol,
                [...(old.seen[symbol] ?? []), { time: now, price }].filter(
                  ({ time }) => time > now - RANGES.hour,
                ),
              ]),
            ),
          },
        }))
      } catch (error) {
        if (signal.aborted) return
        const problem = error instanceof TypeError ? 'You are offline' : (error as Error).message
        setLive((old) => ({ ...old, problem }))
      }
    },
    [symbols],
  )

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    // It goes on in a hidden tab, because that is when a notice is useful.
    const timer = setInterval(() => load(controller.signal), 15_000)
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [load])

  return live
}
