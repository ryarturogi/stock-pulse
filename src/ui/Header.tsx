import Link from 'next/link'
import type { ReactNode } from 'react'
import { Contrast, Logo } from './icons'
import { Notices } from './Notices'

const YEAR = 31_536_000

function changeTheme(): void {
  const root = document.documentElement
  const isDark =
    root.dataset.theme === 'dark' ||
    (!root.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches)
  const theme = isDark ? 'light' : 'dark'
  root.dataset.theme = theme
  // In a cookie, so that the server already sends the page in its color.
  // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not in every browser yet
  document.cookie = `theme=${theme}; path=/; max-age=${YEAR}; samesite=lax`
}

type Props = { market: 'demo' | 'live'; hasLive: boolean; modes: ReactNode }

export function Header({ market, hasLive, modes }: Props) {
  return (
    <header className="header">
      <h1 className="brand">
        <Logo />
        StockPulse
      </h1>
      {hasLive && <MarketSwitch market={market} />}
      <p className="marketNote">
        {market === 'demo'
          ? 'Demo market: the companies are invented and the prices are simulated.'
          : 'Live market: prices from Finnhub, every 15 seconds.'}
      </p>
      <div className="tools">
        {modes}
        <Notices />
        <button
          type="button"
          className="quiet square"
          aria-label="Switch between light and dark"
          onClick={changeTheme}
        >
          <Contrast />
        </button>
      </div>
    </header>
  )
}

export function MarketSwitch({ market }: Pick<Props, 'market'>) {
  return (
    <nav className="markets" aria-label="Market">
      <Link href="/" aria-current={market === 'demo' ? 'page' : undefined}>
        Demo
      </Link>
      <Link href="/?market=live" aria-current={market === 'live' ? 'page' : undefined}>
        Live
      </Link>
    </nav>
  )
}
