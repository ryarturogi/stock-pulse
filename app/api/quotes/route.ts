import { TooManyCalls } from '@/market/cache'
import { hasLiveMarket, liveQuote } from '@/market/finnhub'
import { SYMBOL } from '@/market/types'
import { problem } from '../problem'

const MOST = 12

/** GET /api/quotes?symbols=AAPL,MSFT */
export async function GET(request: Request): Promise<Response> {
  if (!hasLiveMarket()) return problem(503, 'This server has no live market')
  const symbols = new URL(request.url).searchParams.get('symbols')?.split(',') ?? []
  if (symbols.length === 0 || symbols.length > MOST || !symbols.every((s) => SYMBOL.test(s))) {
    return problem(400, `Send from 1 to ${MOST} symbols, separated by commas`)
  }

  const results = await Promise.allSettled(symbols.map(liveQuote))
  const quotes = Object.fromEntries(
    results.flatMap((result, i) =>
      result.status === 'fulfilled' && result.value ? [[symbols[i], result.value]] : [],
    ),
  )
  const failures = results.filter((result) => result.status === 'rejected')
  for (const { reason } of failures) {
    if (!(reason instanceof TooManyCalls)) console.error('quotes', String(reason))
  }
  if (failures.length === symbols.length) {
    const busy = failures.every(({ reason }) => reason instanceof TooManyCalls)
    return busy
      ? problem(429, 'Too many requests. Try again in a minute', { 'Retry-After': '60' })
      : problem(502, 'The live market does not answer')
  }
  // The CDN answers everybody who asks for the same list in the next seconds.
  return Response.json(quotes, {
    headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=15' },
  })
}
