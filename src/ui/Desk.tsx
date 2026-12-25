import { useEffect, useRef, useState } from 'react'
import { COOKIE, MODES, type Mode, type Settings, writeSettings } from '@/film/settings'
import { FilmView } from './FilmView'
import { type DeskProps, useDesk } from './useDesk'
import { WorkView } from './WorkView'

const YEAR = 31_536_000

/** Shows the same prices and lines as a film or as a tool to work with. */
export function Desk({ settings: first, ...props }: DeskProps & { settings: Settings }) {
  const desk = useDesk(props)
  const [settings, setSettings] = useState(first)

  const change = (part: Partial<Settings>) => {
    const next = { ...settings, ...part }
    setSettings(next)
    // In a cookie, so that the server already sends the page that the person chose.
    // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not in every browser yet
    document.cookie = `${COOKIE}=${writeSettings(next)}; path=/; max-age=${YEAR}; samesite=lax`
  }

  // Each view has its own switch, so the focus moves to the new one.
  const shown = useRef(settings.mode)
  useEffect(() => {
    if (shown.current === settings.mode) return
    shown.current = settings.mode
    document.querySelector<HTMLElement>('input[name="mode"]:checked')?.focus()
  }, [settings.mode])

  const modes = <Modes mode={settings.mode} onChange={(mode) => change({ mode })} />
  return settings.mode === 'film' ? (
    <FilmView {...props} desk={desk} modes={modes} settings={settings} onChange={change} />
  ) : (
    <WorkView {...props} desk={desk} modes={modes} />
  )
}

function Modes({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
    <fieldset className="choice modes">
      <legend className="hidden">View</legend>
      {(Object.keys(MODES) as Mode[]).map((item) => (
        <label key={item}>
          <input type="radio" name="mode" checked={item === mode} onChange={() => onChange(item)} />
          {MODES[item]}
        </label>
      ))}
    </fieldset>
  )
}
