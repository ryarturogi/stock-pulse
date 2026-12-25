import { type ReactNode, useRef, useState } from 'react'
import { formatClock, formatPrice } from '@/format'
import type { Range } from '@/market/types'
import { AddCompany } from './AddCompany'
import { Chart } from './Chart'
import { Header } from './Header'
import { useHydrated } from './hooks'
import { LineForm } from './LineForm'
import { Move } from './Move'
import { type DeskProps, type DeskState, describeNearest } from './useDesk'
import { WatchRow } from './WatchRow'

const RANGE_NAMES: Record<Range, string> = { hour: 'Hour', day: 'Day', week: 'Week' }
const MOST = 12

/** The list and the chart, for a person who comes to work with the prices. */
export function WorkView({
  desk,
  modes,
  ...props
}: DeskProps & { desk: DeskState; modes: ReactNode }) {
  const { market, now, watches, quotes, ranges } = props
  const { watch, quote, news } = desk
  const isHydrated = useHydrated()
  const [range, setRange] = useState<Range>('hour')
  const stage = useRef<HTMLElement>(null)

  return (
    <>
      <Header market={market} hasLive={props.hasLive} modes={modes} />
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
                  desk.select(item.symbol)
                  // On a phone, the chart is above the list and may be out of sight.
                  if ((stage.current?.getBoundingClientRect().top ?? 0) < 0) {
                    stage.current?.scrollIntoView()
                  }
                }}
                onRemove={() => desk.remove(item.symbol)}
              />
            ))}
          </ul>
          {watches.length < MOST ? (
            <AddCompany
              search={props.search}
              watched={watches.map(({ symbol }) => symbol)}
              onAdd={desk.add}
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
                onDraw={desk.draw}
              />
              <LineForm
                key={`form-${watch.symbol}`}
                line={watch.line}
                price={quote.price}
                onDraw={desk.draw}
                onErase={desk.erase}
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
