import { formatPercent } from '@/format'
import type { Quote } from '@/market/types'
import { Down, Up } from './icons'

/** How much a price moved. The arrow and the words say it, so color is not needed. */
export function Move({ quote, since }: { quote: Quote; since?: string }) {
  const move = quote.price / quote.reference - 1
  const isUp = move >= 0
  return (
    <span className="move">
      {isUp ? <Up /> : <Down />}
      <span className="hidden">{isUp ? 'up' : 'down'} </span>
      {formatPercent(Math.abs(move))}
      {since && ` ${since}`}
    </span>
  )
}
