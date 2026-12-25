import { type FormEvent, useId, useState } from 'react'
import { formatClock, formatPercent, formatPrice } from '@/format'
import { distance, type Line } from '@/watch/watch'

type Props = {
  line: Line | null
  price: number
  onDraw: (price: number) => void
  onErase: () => void
  /** For a place with little room, where the drawing already says how far the line is. */
  isShort?: boolean
}

/** Says where the line is and lets a person write its price, for those who do not drag it. */
export function LineForm({ line, price, onDraw, onErase, isShort = false }: Props) {
  const id = useId()
  const [problem, setProblem] = useState('')

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const value = Math.round(Number(new FormData(event.currentTarget).get('line')) * 100) / 100
    const found =
      value > 0
        ? value === price
          ? 'The price is already there. Write another one'
          : ''
        : 'Write a price above zero'
    setProblem(found)
    if (found === '') onDraw(value)
  }

  return (
    <form className="lineForm" onSubmit={submit} noValidate>
      <p className={isShort ? 'hidden' : 'lineState'}>
        {!line && 'Draw a line to know when the price gets there.'}
        {line?.crossedAt === null &&
          `The price has to go ${line.side === 'above' ? 'up' : 'down'} ${formatPercent(distance(line, price))} to reach your line.`}
        {line && line.crossedAt !== null && (
          <>
            The price crossed your line of {formatPrice(line.price)} at{' '}
            {formatClock(line.crossedAt)}.
          </>
        )}
      </p>
      <div className="lineFields">
        <label htmlFor={id}>
          {isShort
            ? 'Your line, in dollars'
            : 'Your line, in dollars. You can also drag it on the chart.'}
        </label>
        <input
          // A line that moves on the chart also changes what the field says.
          key={line?.price ?? 'none'}
          id={id}
          name="line"
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0.01"
          defaultValue={(line?.price ?? price).toFixed(2)}
          aria-invalid={problem !== ''}
          aria-describedby={`${id}-problem`}
        />
        <button type="submit" className="main">
          {isShort ? 'Set' : line ? 'Move the line' : 'Draw the line'}
        </button>
        {line && line.crossedAt !== null && (
          <button type="button" onClick={() => onDraw(line.price)}>
            {isShort ? 'Again' : 'Watch for it to come back'}
          </button>
        )}
        {line && (
          <button type="button" className="quiet" onClick={onErase}>
            Erase
          </button>
        )}
      </div>
      <p className="problem" id={`${id}-problem`} role="alert">
        {problem}
      </p>
    </form>
  )
}
