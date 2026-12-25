import { TooManyCalls } from '@/market/cache'
import { hasLiveMarket, searchCompanies } from '@/market/finnhub'
import { problem } from '../problem'

/** GET /api/search?q=apple */
export async function GET(request: Request): Promise<Response> {
  if (!hasLiveMarket()) return problem(503, 'This server has no live market')
  const q = new URL(request.url).searchParams.get('q')?.trim() ?? ''
  if (q.length < 1 || q.length > 40) return problem(400, 'Send a text of 1 to 40 characters')
  try {
    return Response.json(await searchCompanies(q), {
      headers: { 'Cache-Control': 'public, s-maxage=3600' },
    })
  } catch (error) {
    if (error instanceof TooManyCalls) {
      return problem(429, 'Too many requests. Try again in a minute', { 'Retry-After': '60' })
    }
    console.error('search', String(error))
    return problem(502, 'The live market does not answer')
  }
}
