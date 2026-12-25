import { hasLiveMarket } from '@/market/finnhub'
import { DemoDesk, LiveDesk } from '@/ui/Markets'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ market?: string | string[] }>
}) {
  const hasLive = hasLiveMarket()
  const isLive = hasLive && (await searchParams).market === 'live'
  const start = Date.now()
  return isLive ? <LiveDesk start={start} /> : <DemoDesk start={start} hasLive={hasLive} />
}
