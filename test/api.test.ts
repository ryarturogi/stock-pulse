import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { proxy } from '../proxy'

const load = async () => ({
  quotes: (await import('../app/api/quotes/route')).GET,
  search: (await import('../app/api/search/route')).GET,
  health: (await import('../app/api/health/route')).GET,
})
const ask = (path: string) => new Request(`http://localhost${path}`)

beforeEach(() => {
  // Each test starts with an empty cache.
  vi.resetModules()
  vi.stubEnv('FINNHUB_API_KEY', 'test')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('without a key', () => {
  it('says that there is no live market', async () => {
    vi.stubEnv('FINNHUB_API_KEY', '')
    const { quotes, search, health } = await load()
    expect((await quotes(ask('/api/quotes?symbols=AAPL'))).status).toBe(503)
    expect((await search(ask('/api/search?q=apple'))).status).toBe(503)
    expect(await health().json()).toEqual({ status: 'ok', liveMarket: false })
  })
})

describe('quotes', () => {
  it('sends the key in a header, never in the address', async () => {
    const fetch = vi.fn(async () => Response.json({ c: 10, pc: 9, t: 1 }))
    vi.stubGlobal('fetch', fetch)
    const response = await (await load()).quotes(ask('/api/quotes?symbols=AAPL'))
    expect(await response.json()).toEqual({ AAPL: { price: 10, reference: 9, time: 1000 } })
    expect(response.headers.get('Cache-Control')).toContain('s-maxage=15')
    const [address, options] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(address).toBe('https://finnhub.io/api/v1/quote?symbol=AAPL')
    expect(options.headers).toEqual({ 'X-Finnhub-Token': 'test' })
  })
  it('leaves out what failed and keeps the rest', async () => {
    vi.stubGlobal('fetch', async (address: string) => {
      if (address.includes('BAD')) return new Response('', { status: 500 })
      if (address.includes('NONE')) return Response.json({ c: 0, pc: 0, t: 0 })
      return Response.json({ c: 10, pc: 9, t: 1 })
    })
    const response = await (await load()).quotes(ask('/api/quotes?symbols=AAPL,BAD,NONE'))
    expect(response.status).toBe(200)
    expect(Object.keys(await response.json())).toEqual(['AAPL'])
  })
  it('answers 502 when Finnhub is down, without its details', async () => {
    vi.stubGlobal('fetch', async () => new Response('secret detail', { status: 500 }))
    const response = await (await load()).quotes(ask('/api/quotes?symbols=AAPL'))
    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ status: 502, title: 'The live market does not answer' })
  })
  it('answers 429 when the calls of the minute are over', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ c: 10, pc: 9, t: 1 }))
    const { quotes } = await load()
    for (let i = 0; i < 50; i++) await quotes(ask(`/api/quotes?symbols=A${i}`))
    const response = await quotes(ask('/api/quotes?symbols=LATE'))
    expect(response.status).toBe(429)
    expect(response.headers.get('Retry-After')).toBe('60')
  })
  it.each(['', '?symbols=', '?symbols=../x', '?symbols=a', `?symbols=${'A,'.repeat(12)}A`])(
    'refuses %j',
    async (query) => {
      expect((await (await load()).quotes(ask(`/api/quotes${query}`))).status).toBe(400)
    },
  )
})

describe('search', () => {
  it('finds companies', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ result: [{ symbol: 'AAPL', description: 'APPLE INC' }] }),
    )
    const response = await (await load()).search(ask('/api/search?q=apple'))
    expect(await response.json()).toEqual([{ symbol: 'AAPL', name: 'APPLE INC' }])
  })
  it('refuses an empty or a very long text, and reports a failure', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 401 }))
    const { search } = await load()
    expect((await search(ask('/api/search?q=%20'))).status).toBe(400)
    expect((await search(ask(`/api/search?q=${'a'.repeat(41)}`))).status).toBe(400)
    expect((await search(ask('/api/search?q=apple'))).status).toBe(502)
  })
  it('answers 429 when the calls of the minute are over', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ result: [] }))
    const { search } = await load()
    for (let i = 0; i < 50; i++) await search(ask(`/api/search?q=${i}`))
    expect((await search(ask('/api/search?q=late'))).status).toBe(429)
  })
})

describe('proxy', () => {
  it('gives every page another nonce, and no unsafe scripts', () => {
    const policy = () =>
      proxy(new NextRequest('http://localhost/')).headers.get('Content-Security-Policy') ?? ''
    expect(policy()).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/)
    expect(policy()).not.toContain('unsafe')
    expect(policy()).not.toBe(policy())
  })
})
