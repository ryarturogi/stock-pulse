import { cookies } from 'next/headers'
import { COOKIE, readSettings } from '@/film/settings'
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
  const settings = readSettings((await cookies()).get(COOKIE)?.value)
  return isLive ? (
    <LiveDesk start={start} settings={settings} />
  ) : (
    <DemoDesk start={start} settings={settings} hasLive={hasLive} />
  )
}
