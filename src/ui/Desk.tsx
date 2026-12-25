import { useEffect, useRef, useState } from 'react'
import { formatClock, formatPercent, formatPrice } from '@/format'
import type { Company, Point, Quote, Range } from '@/market/types'
import { notify } from '@/watch/notices'
import { saveWatches } from '@/watch/storage'
import { checkLine, distance, drawLine, type Watch } from '@/watch/watch'
import { AddCompany } from './AddCompany'
import { Chart } from './Chart'
import { Header } from './Header'
import { useHydrated } from './hooks'
import { LineForm } from './LineForm'
import { Move } from './Move'
import { WatchRow } from './WatchRow'

type Props = {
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

const RANGE_NAMES: Record<Range, string> = { hour: 'Hour', day: 'Day', week: 'Week' }
const MOST = 12

export function Desk(props: Props) {
  const { market, now, storageKey, watches, quotes, ranges } = props
  const isHydrated = useHydrated()
  const [selected, setSelected] = useState<string | null>(null)
  const [range, setRange] = useState<Range>('hour')
  const [news, setNews] = useState('')
  const stage = useRef<HTMLElement>(null)
  const watch = watches.find(({ symbol }) => symbol === selected) ?? watches[0]
  const quote = watch && quotes[watch.symbol]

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
    const crossed = next.filter((item, i) => item !== watches[i])
    if (crossed.length === 0) return
    saveWatches(storageKey, next)
    setNews(
      crossed
        .map(({ name, line }) => `${name} crossed your line of ${formatPrice(line?.price ?? 0)}.`)
        .join(' '),
    )
    for (const { name, symbol, line } of crossed) {
      notify(
        `${name} crossed your line`,
        `The line is at ${formatPrice(line?.price ?? 0)}.`,
        symbol,
      )
    }
  }, [watches, quotes, now, storageKey])

  return (
    <>
      <Header market={market} hasLive={props.hasLive} />
      <main className="desk">
        <section className="list" aria-labelledby="list-title">
          <h2 id="list-title">Your prices</h2>
          <p className="nearest">{describeNearest(watches, quotes)}</p>
          <ul className="rows">
            {watches.map((item) => (
              <WatchRow
                key={item.symbol}
                watch={item}
                quote={quotes[item.symbol]}
                isSelected={item === watch}
                onSelect={() => {
                  setSelected(item.symbol)
                  // On a phone, the chart is above the list and may be out of sight.
                  if ((stage.current?.getBoundingClientRect().top ?? 0) < 0) {
                    stage.current?.scrollIntoView()
                  }
                }}
                onRemove={() => save(watches.filter((other) => other !== item))}
              />
            ))}
          </ul>
          {watches.length < MOST ? (
            <AddCompany
              search={props.search}
              watched={watches.map(({ symbol }) => symbol)}
              onAdd={(company) => {
                save([...watches, { ...company, line: null }])
                setSelected(company.symbol)
              }}
            />
          ) : (
            <p className="addStatus">You can watch {MOST} companies. Remove one to add another.</p>
          )}
        </section>

        <section className="stage" ref={stage} aria-label={watch?.name ?? 'Price'}>
          <p className="news" role="status" data-empty={news === '' || undefined}>
            {news}
          </p>
          {props.problem && (
            <p className="outage">
              {props.problem}. These are the last prices we have, from{' '}
              {isHydrated && formatClock(now)}.
            </p>
          )}
          {watch && quote && (
            <>
              <div className="stageHead">
                <div>
                  <h2>
                    {watch.name} <span className="symbol">{watch.symbol}</span>
                  </h2>
                  <p className="figure">
                    <span className="figurePrice">{formatPrice(quote.price)}</span>
                    <Move quote={quote} since={props.since} />
                  </p>
                </div>
                {ranges.length > 1 && (
                  <fieldset className="ranges">
                    <legend className="hidden">Time on the chart</legend>
                    {ranges.map((item) => (
                      <label key={item}>
                        <input
                          type="radio"
                          name="range"
                          checked={item === range}
                          onChange={() => setRange(item)}
                        />
                        {RANGE_NAMES[item]}
                      </label>
                    ))}
                  </fieldset>
                )}
              </div>
              <Chart
                key={watch.symbol}
                name={watch.name}
                points={props.history(watch.symbol, range)}
                range={range}
                now={now}
                line={watch.line}
                onDraw={(price) => change(watch.symbol, drawLine(price, quote.price))}
              />
              <LineForm
                key={`form-${watch.symbol}`}
                line={watch.line}
                price={quote.price}
                onDraw={(price) => change(watch.symbol, drawLine(price, quote.price))}
                onErase={() => change(watch.symbol, null)}
              />
              {market === 'live' && (
                <p className="footnote">
                  The chart starts when you open this page. Last trade:{' '}
                  {isHydrated && new Date(quote.time).toLocaleString('en-US')}.
                </p>
              )}
            </>
          )}
          {watch && !quote && <p className="empty">Waiting for the price of {watch.name}.</p>}
          {!watch && (
            <p className="empty">
              Your list is empty. Search for a company to draw your first line.
            </p>
          )}
        </section>
      </main>
      <footer className="footer">
        <p>
          StockPulse reports prices and lines. It does not give advice. Your list stays in this
          browser.
        </p>
        <a href="https://github.com/ryarturogi/stock-pulse">Source code</a>
      </footer>
    </>
  )
}

function describeNearest(watches: Watch[], quotes: Record<string, Quote>): string {
  const waiting = watches.flatMap(({ name, symbol, line }) => {
    const quote = quotes[symbol]
    return quote && line?.crossedAt === null ? [{ name, part: distance(line, quote.price) }] : []
  })
  const [nearest] = waiting.sort((a, b) => a.part - b.part)
  return nearest
    ? `${nearest.name} is the closest to its line: ${formatPercent(nearest.part)} to go.`
    : 'No price has a line to reach.'
}
