# StockPulse

Draw a line on a price, and StockPulse tells you when the price crosses it.

**[Open StockPulse](https://stock-pulse-theta.vercel.app)**

![The cabin of a ship with worn panels and small lamps. The chart of a price glows in green on its large screen, and a planet with rings fills the window.](docs/film-cabin-1979.jpg)

There are two ways to see the same prices.

**Film** puts them in a scene from a space film that never existed. The chart is on the large screen of a ship, and the light of the scene follows the market: calm when prices rest, a storm when they jump. Choose where you are (a cabin, a control room, a ship that travels to a planet or a station in orbit), the year of the film (1968, 1969, 1979 or 1984) and what happens when a price crosses your line: an alarm and a sunrise, a jump to another planet, or only a light that blinks. The ship has sound, and it starts only if you ask.

![Four scenes: a white station of 1968 over the Earth, a ship of 1969 on its way to a gray moon, a worn cabin of 1979 and a control room of 1984 with neon light.](docs/film-eras.jpg)

**Work** is a list and a chart. It works like a nautical chart. The price sails on the water, your line is the coast, and the water gets bluer as the price comes near. In the list, the same blue shows which price is closest to its line.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/stockpulse-dark.png">
  <img src="docs/stockpulse-light.png" alt="The work view, with five prices at the left, and at the right the chart of one of them, with water that gets bluer near the line and land beyond it.">
</picture>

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
- Opens without a connection after the first visit, with the demo market and the scenes you have seen.
- Keeps your list in your browser. There are no accounts, cookies for tracking or analytics. One cookie keeps the color of the page, and another one the scene.

StockPulse does not give financial advice.

## Work on it

| Command      | What it does                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------- |
| `pnpm check` | Everything that CI runs                                                                      |
| `pnpm test`  | Unit and component tests with Vitest                                                         |
| `pnpm e2e`   | Browser tests with Playwright and axe, on a desktop and a phone. It needs `pnpm build` first |

The scenes are Python scripts for Blender, in [`film/`](film/README.md).

[ARCHITECTURE.md](ARCHITECTURE.md) explains how the parts fit and why.
