import 'server-only'
import { createCache } from './cache'
import { type Company, type Quote, SYMBOL } from './types'

const BASE = 'https://finnhub.io/api/v1'

/** The free plan allows 60 calls a minute. The rest is a margin for other instances. */
const calls = createCache({ callsPerMinute: 50 })

export const hasLiveMarket = (): boolean => Boolean(process.env.FINNHUB_API_KEY)

async function ask(path: string, query: Record<string, string>): Promise<unknown> {
  const response = await fetch(`${BASE}${path}?${new URLSearchParams(query)}`, {
    // In a header, because addresses end up in logs.
    headers: { 'X-Finnhub-Token': process.env.FINNHUB_API_KEY ?? '' },
    signal: AbortSignal.timeout(5_000),
    cache: 'no-store',
  })
  if (!response.ok) throw new Error(`Finnhub answered ${response.status} to ${path}`)
  return response.json()
}

/** `null` means that Finnhub does not know the symbol. */
export function liveQuote(symbol: string): Promise<Quote | null> {
  return calls.get(`quote:${symbol}`, 15_000, async () =>
    readQuote(await ask('/quote', { symbol })),
  )
}

export function searchCompanies(text: string): Promise<Company[]> {
  const q = text.trim().toLowerCase()
  return calls.get(`search:${q}`, 3_600_000, async () => readCompanies(await ask('/search', { q })))
}

export function readQuote(data: unknown): Quote | null {
  const { c, pc, t } = data as Record<string, unknown>
  if (typeof c !== 'number' || typeof pc !== 'number' || typeof t !== 'number') {
    throw new Error('Finnhub sent a quote in an unknown format')
  }
  // Finnhub answers an unknown symbol with zeros, not with an error.
  return c > 0 && pc > 0 ? { price: c, reference: pc, time: t * 1000 } : null
}

export function readCompanies(data: unknown): Company[] {
  const { result } = data as { result?: unknown }
  if (!Array.isArray(result)) throw new Error('Finnhub sent a search in an unknown format')
  return result
    .filter(({ symbol, description }) => SYMBOL.test(symbol) && typeof description === 'string')
    .slice(0, 8)
    .map(({ symbol, description }) => ({ symbol, name: description }))
}
