import { useMemo, useSyncExternalStore } from 'react'
import { readWatches, type Watch } from './watch'

const listeners = new Set<() => void>()
/** Keeps the list for this visit when the browser does not let us save it. */
const memory = new Map<string, string>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null
  } catch {
    return memory.get(key) ?? null
  }
}

export function saveWatches(key: string, watches: Watch[]): void {
  const text = JSON.stringify(watches)
  memory.set(key, text)
  try {
    localStorage.setItem(key, text)
  } catch {
    // The list still works until the page closes.
  }
  for (const listener of listeners) listener()
}

/** The saved list, the same in every tab, or `null` if there is none yet. */
export function useSavedWatches(key: string): Watch[] | null {
  const text = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  )
  return useMemo(() => readWatches(text), [text])
}
