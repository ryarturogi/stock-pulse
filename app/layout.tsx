import type { Metadata, Viewport } from 'next'
import { Archivo, B612_Mono } from 'next/font/google'
import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import './globals.css'
import './film.css'

const archivo = Archivo({ subsets: ['latin'], style: ['normal', 'italic'], axes: ['wdth'] })

/** Made for the screens of airplanes. Only the film uses it. */
const cockpit = B612_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--cockpit',
  preload: false,
})

const description =
  'Draw a line on a price and StockPulse tells you when the price crosses it. Try it with a simulated market that never closes.'

export const metadata: Metadata = {
  metadataBase: new URL('https://stock-pulse-theta.vercel.app'),
  title: 'StockPulse: know when a price crosses your line',
  description,
  openGraph: { title: 'StockPulse', description, type: 'website', url: '/' },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f3dfa8' },
    { media: '(prefers-color-scheme: dark)', color: '#2b2413' },
  ],
}

export default async function Layout({ children }: { children: ReactNode }) {
  const theme = (await cookies()).get('theme')?.value
  return (
    <html
      lang="en"
      className={`${archivo.className} ${cockpit.variable}`}
      data-theme={theme === 'dark' || theme === 'light' ? theme : undefined}
    >
      <body>{children}</body>
    </html>
  )
}
