import dynamic from 'next/dynamic'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { stormOf } from '@/film/mood'
import {
  CROSSINGS,
  type Crossing,
  ERAS,
  type Era,
  SCENES,
  type Scene,
  type Settings,
} from '@/film/settings'
import type { Sound } from '@/film/sound'
import { formatPercent, formatPrice } from '@/format'
import { distance } from '@/watch/watch'
import { MarketSwitch } from './Header'
import { useHydrated } from './hooks'
import { Play, Quiet, Speaker } from './icons'
import { LineForm } from './LineForm'
import { Notices } from './Notices'
import type { DeskProps, DeskState } from './useDesk'

// Without its code, for example with no connection, the film says so and the prices stay.
const Cinema = dynamic(() => import('@/film/Cinema').catch(() => ({ default: NoCinema })), {
  ssr: false,
})
function NoCinema({ onFail }: { onFail: (problem: string) => void }) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: it fails once
  useEffect(() => onFail('The code of the film did not load'), [])
  return null
}

type Props = DeskProps & {
  desk: DeskState
  modes: ReactNode
  settings: Settings
  onChange: (part: Partial<Settings>) => void
}

/** The prices as a scene of a film. The controls are in the black bands, as subtitles are. */
export function FilmView({ desk, modes, settings, onChange, ...props }: Props) {
  const { watches, quotes, now } = props
  const { watch, quote, news, crossed } = desk
  const { scene, era, crossing } = settings
  const isHydrated = useHydrated()
  const [problem, setProblem] = useState('')
  const points = watch ? props.history(watch.symbol, 'hour') : []
  const sound = useSound(crossed, crossing, stormOf(points))

  const choose = (part: Partial<Settings>) => {
    sound.click()
    setProblem('')
    onChange(part)
  }

  return (
    <div className="film" data-era={era}>
      <header className="filmTop">
        <h1>StockPulse</h1>
        {props.hasLive && <MarketSwitch market={props.market} />}
        {props.market === 'demo' && (
          <p className="filmNote">Invented companies, simulated prices</p>
        )}
        <p className="filmNews" role="status">
          {problem || props.problem || news}
        </p>
        <div className="filmTools">
          <Notices />
          <button type="button" className="quiet" aria-pressed={sound.isOn} onClick={sound.toggle}>
            {sound.isOn ? <Speaker /> : <Quiet />}
            <span className="toolText">Sound</span>
          </button>
          {modes}
        </div>
      </header>

      <main className="filmStage" aria-label={watch?.name ?? 'Price'}>
        {/* biome-ignore lint/performance/noImgElement: a still frame, already in its final size */}
        <img
          className="still"
          src={`/film/${scene}-${era}/still.avif`}
          alt=""
          width="1600"
          height="900"
        />
        {/* The scene is a picture. This is what its screens say. */}
        <ul className="hidden">
          {watches.map(({ symbol, name, line }) => {
            const other = quotes[symbol]
            return (
              other && (
                <li key={symbol}>
                  {name}: {formatPrice(other.price)}
                  {line && `, ${formatPercent(distance(line, other.price))} from your line`}
                </li>
              )
            )
          })}
        </ul>
        {watch && quote && isHydrated && problem === '' && (
          <Cinema
            settings={settings}
            subject={{ watch, quote, points, range: 'hour', now, line: watch.line }}
            others={watches.flatMap((item) => {
              const other = quotes[item.symbol]
              return other && item !== watch
                ? [{ watch: item, quote: other, points: props.history(item.symbol, 'hour') }]
                : []
            })}
            closeness={watches.map(({ symbol, line }) => {
              const other = quotes[symbol]
              if (!line || !other) return 0
              return line.crossedAt === null
                ? Math.max(0, 1 - distance(line, other.price) / 0.03)
                : 1
            })}
            crossed={crossed}
            onDraw={desk.draw}
            onFail={() =>
              setProblem('The film needs WebGL 2 and a connection. Work has the same prices.')
            }
          />
        )}
      </main>

      <footer className="filmDeck">
        <label className="field">
          <span>Company</span>
          <select
            value={watch?.symbol ?? ''}
            onChange={(event) => {
              sound.click()
              desk.select(event.target.value)
            }}
          >
            {watches.map(({ symbol, name }) => (
              <option key={symbol} value={symbol}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {watch && quote && (
          <LineForm
            key={watch.symbol}
            line={watch.line}
            price={quote.price}
            onDraw={desk.draw}
            onErase={desk.erase}
            isShort
          />
        )}
        <Choice
          name="Scene"
          all={SCENES}
          value={scene}
          onChange={(next: Scene) => choose({ scene: next })}
        />
        <Choice
          name="Film of"
          all={ERAS}
          value={era}
          onChange={(next: Era) => choose({ era: next })}
        />
        <div className="crossing">
          <label className="field">
            <span>When it crosses</span>
            <select
              value={crossing}
              onChange={(event) => {
                choose({ crossing: event.target.value as Crossing })
                desk.playCrossing()
              }}
            >
              {Object.entries(CROSSINGS).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="square"
            aria-label="Play it now"
            onClick={desk.playCrossing}
          >
            <Play />
          </button>
        </div>
      </footer>
    </div>
  )
}

type ChoiceProps<T extends string> = {
  name: string
  all: Readonly<Record<string, string>>
  value: T
  onChange: (value: T) => void
}

function Choice<T extends string>({ name, all, value, onChange }: ChoiceProps<T>) {
  return (
    <fieldset className="field">
      <legend>{name}</legend>
      <div className="choice">
        {Object.entries(all).map(([key, text]) => (
          <label key={key}>
            <input
              type="radio"
              name={name}
              checked={key === value}
              onChange={() => onChange(key as T)}
            />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** The sound starts only when the person asks for it, and its code loads at that moment. */
function useSound(crossed: number, crossing: Crossing, storm: number) {
  const [isOn, setIsOn] = useState(false)
  const sound = useRef<Sound | null>(null)
  const context = useRef<AudioContext | null>(null)
  const last = useRef(crossed)

  useEffect(() => {
    if (crossed === last.current) return
    last.current = crossed
    sound.current?.cross(crossing)
  }, [crossed, crossing])
  useEffect(() => sound.current?.storm(storm), [storm])
  const stop = useCallback(() => {
    if (sound.current) sound.current.close()
    else context.current?.close()
    sound.current = null
    context.current = null
  }, [])
  useEffect(() => stop, [stop])

  const toggle = useCallback(async () => {
    if (context.current) {
      stop()
      setIsOn(false)
      return
    }
    // Phones allow sound only when it starts in the tap itself, before the code loads.
    const mine = new AudioContext()
    context.current = mine
    setIsOn(true)
    try {
      const { Sound } = await import('@/film/sound')
      if (context.current === mine) sound.current = new Sound(mine)
    } catch {
      if (context.current !== mine) return
      stop()
      setIsOn(false)
    }
  }, [stop])
  return { isOn, toggle, click: () => sound.current?.click() }
}
