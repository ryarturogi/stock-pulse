import { hasLiveMarket } from '@/market/finnhub'

export const dynamic = 'force-dynamic'

export function GET(): Response {
  return Response.json(
    { status: 'ok', liveMarket: hasLiveMarket() },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
