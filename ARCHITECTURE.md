# Architecture

StockPulse is one Next.js 16 page and three small routes. There is no database.

```mermaid
flowchart LR
  demo["Demo market<br>src/market/demo.ts"] --> desk["Desk<br>src/ui"]
  live["Live market<br>useLiveQuotes"] --> desk
  desk --> watch["Lines and crossings<br>src/watch"]
  watch --> browser[("localStorage")]
  watch --> notice["System notice<br>public/sw.js"]
  live -->|"every 15 s"| api["/api/quotes, /api/search"]
  api --> cache["Cache and limit<br>src/market/cache.ts"]
  cache -->|"key in a header"| finnhub["Finnhub"]
```

| Folder        | What is in it                                                             |
| ------------- | ------------------------------------------------------------------------- |
| `app/`        | The page, the routes and the styles                                       |
| `src/market/` | Where prices come from                                                    |
| `src/watch/`  | The list, the lines, and when a price crosses one. No React in `watch.ts` |
| `src/ui/`     | What is on the screen. It does not know which market it shows             |

## Why it works this way

**Simulated prices come from a formula.** `demoPrice(symbol, time)` adds waves of noise that depend only on the company and the moment. The server, every visitor and yesterday's chart agree, and nothing is stored or sent.

**The browser asks every 15 seconds instead of keeping a stream open.** A stream would hold a server function for each visitor. With requests, the CDN gives the same answer to everybody who asks for the same symbols, and the key's limit lasts longer.

**The Finnhub key never leaves the server.** Only `src/market/finnhub.ts` reads it, and `server-only` breaks the build if the browser code imports that file. The key goes in a header, because addresses end up in logs. The routes accept only valid symbols, and each server instance makes at most 50 calls a minute.

**The page is made for each visit.** `proxy.ts` gives it a new nonce, so the browser runs only our scripts. This also lets the server send the current prices and the chosen color, so nothing flashes.

**There is no push from a server.** Version 1 had routes that accepted any push subscription without knowing who sent it, and kept them in memory. A notice now comes from the open page. To get one with the page closed, the app would need accounts and a job that watches the prices.

## Design rules

- Magenta is only for what the person marks: the line, its price and its button.
- Blue is only for the distance to the line: 0.5%, 1.5% and 3%. The list and the chart use the same limits, from `DEPTHS`.
- Up and down have an arrow and a word for screen readers, not a color.
- What is simulated says so on the screen.
- What belongs to the water is in italics, as on a nautical chart.
