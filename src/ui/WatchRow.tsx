import { formatPercent, formatPrice } from '@/format'
import type { Quote } from '@/market/types'
import { depth, distance, type Watch } from '@/watch/watch'
import { Close } from './icons'
import { Move } from './Move'

type Props = {
  watch: Watch
  quote: Quote | undefined
  isSelected: boolean
  onSelect: () => void
  onRemove: () => void
}

export function WatchRow({ watch, quote, isSelected, onSelect, onRemove }: Props) {
  return (
    <li className="row" data-selected={isSelected || undefined}>
      <button type="button" className="rowMain" aria-pressed={isSelected} onClick={onSelect}>
        <span className="rowName">
          {watch.name}
          <span className="symbol"> {watch.symbol}</span>
        </span>
        {quote ? (
          <>
            <span className="rowPrice">{formatPrice(quote.price)}</span>
            <Move quote={quote} />
          </>
        ) : (
          <span className="rowPrice waiting">Waiting for a price</span>
        )}
        <Sounding watch={watch} quote={quote} />
      </button>
      <button
        type="button"
        className="quiet square rowRemove"
        aria-label={`Stop watching ${watch.name}`}
        onClick={onRemove}
      >
        <Close />
      </button>
    </li>
  )
}

/** The distance to the line. The closer, the bluer, as the water of a nautical chart. */
function Sounding({ watch: { line }, quote }: Pick<Props, 'watch' | 'quote'>) {
  if (!line || !quote) return <span className="sounding">No line</span>
  if (line.crossedAt !== null) {
    return (
      <span className="sounding" data-crossed>
        Crossed
      </span>
    )
  }
  const part = distance(line, quote.price)
  return (
    <span className="sounding" data-depth={depth(part)}>
      {formatPercent(part)} <span className="soundingUnit">to go</span>
    </span>
  )
}
