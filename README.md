# StockPulse

Draw a line on a price, and StockPulse tells you when the price crosses it.

**[Open StockPulse](https://stock-pulse-theta.vercel.app)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/stockpulse-dark.png">
  <img src="docs/stockpulse-light.png" alt="StockPulse with five prices at the left, and at the right the chart of one of them, with water that gets bluer near the line and land beyond it.">
</picture>

The chart works like a nautical chart. The price sails on the water, your line is the coast, and the water gets bluer as the price comes near. In the list, the same blue shows which price is closest to its line.

## Run it

You need Node 24 and pnpm.

```sh
pnpm install
pnpm dev
```

Open `http://localhost:3000`. No key is needed: the demo market has twelve invented companies whose simulated prices never stop.

For real prices, copy `.env.example` to `.env.local` and add a [Finnhub](https://finnhub.io) key. The header then has a switch between the demo and the live market.

## What it does

- Watches up to twelve prices, each with a line above or below it.
- Tells you about a crossing on the page, and with a system notice if you allow it, while the page is open.
- Moves a line by dragging it, with the arrow keys or by writing its price.
- Shows the last hour, day and week in the demo market. The live chart starts when you open the page, because the free Finnhub plan has no past prices.
- Opens without a connection after the first visit, with the demo market.
- Keeps your list in your browser. There are no accounts, cookies for tracking or analytics.

StockPulse does not give financial advice.

## Work on it

| Command      | What it does                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------- |
| `pnpm check` | Everything that CI runs                                                                      |
| `pnpm test`  | Unit and component tests with Vitest                                                         |
| `pnpm e2e`   | Browser tests with Playwright and axe, on a desktop and a phone. It needs `pnpm build` first |

[ARCHITECTURE.md](ARCHITECTURE.md) explains how the parts fit and why.
