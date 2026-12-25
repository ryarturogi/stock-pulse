import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'StockPulse',
    short_name: 'StockPulse',
    description: 'Know when a price crosses your line.',
    start_url: '/',
    display: 'standalone',
    background_color: '#fbfdfd',
    theme_color: '#f3dfa8',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
