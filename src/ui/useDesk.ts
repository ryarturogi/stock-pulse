import { useCallback, useEffect, useState } from 'react'
import { formatPercent, formatPrice } from '@/format'
import type { Company, Point, Quote, Range } from '@/market/types'
import { notify } from '@/watch/notices'
import { saveWatches } from '@/watch/storage'
import { checkLine, distance, drawLine, type Watch } from '@/watch/watch'

export type DeskProps = {
  market: 'demo' | 'live'
  hasLive: boolean
  now: number
  storageKey: string
  watches: Watch[]
  quotes: Record<string, Quote>
  ranges: Range[]
  history: (symbol: string, range: Range) => Point[]
  search: (text: string, signal: AbortSignal) => Promise<Company[]>
  /** The time that a move covers, in words. */
  since: string
  problem?: string
}

/** What a person does with the prices. The film and the work view show it in their own way. */
export function useDesk({ now, storageKey, watches, quotes }: DeskProps) {
  const [selected, setSelected] = useState<string | null>(null)
  const [news, setNews] = useState('')
  const [crossed, setCrossed] = useState(0)
  const watch = watches.find(({ symbol }) => symbol === selected) ?? watches[0]
  const save = (next: Watch[]) => saveWatches(storageKey, next)
  const change = (symbol: string, line: Watch['line']) => {
    setNews('')
    save(watches.map((item) => (item.symbol === symbol ? { ...item, line } : item)))
  }

  useEffect(() => {
    navigator.serviceWorker?.register('/sw.js')
  }, [])

  useEffect(() => {
    const next = watches.map((item) => {
      const price = quotes[item.symbol]?.price
      return price === undefined ? item : checkLine(item, price, now)
    })
    const reached = next.filter((item, i) => item !== watches[i])
    if (reached.length === 0) return
    saveWatches(storageKey, next)
    setCrossed((count) => count + 1)
    setNews(
      reached
        .map(({ name, line }) => `${name} crossed your line of ${formatPrice(line?.price ?? 0)}.`)
        .join(' '),
    )
    for (const { name, symbol, line } of reached) {
      notify(
        `${name} crossed your line`,
        `The line is at ${formatPrice(line?.price ?? 0)}.`,
        symbol,
      )
    }
  }, [watches, quotes, now, storageKey])

  return {
    watch,
    quote: watch && quotes[watch.symbol],
    news,
    /** How many times a price crossed a line since the page opened. */
    crossed,
    playCrossing: useCallback(() => setCrossed((count) => count + 1), []),
    select: setSelected,
    draw: (price: number) => {
      const quote = watch && quotes[watch.symbol]
      if (quote) change(watch.symbol, drawLine(price, quote.price))
    },
    erase: () => watch && change(watch.symbol, null),
    add: (company: Company) => {
      save([...watches, { ...company, line: null }])
      setSelected(company.symbol)
    },
    remove: (symbol: string) => save(watches.filter((other) => other.symbol !== symbol)),
  }
}

export type DeskState = ReturnType<typeof useDesk>

export function describeNearest(watches: Watch[], quotes: Record<string, Quote>): string {
  const waiting = watches.flatMap(({ name, symbol, line }) => {
    const quote = quotes[symbol]
    return quote && line?.crossedAt === null ? [{ name, part: distance(line, quote.price) }] : []
  })
  const [nearest] = waiting.sort((a, b) => a.part - b.part)
  return nearest
    ? `${nearest.name} is the closest to its line: ${formatPercent(nearest.part)} to go.`
    : 'No price has a line to reach.'
}
