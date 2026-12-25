# Architecture

StockPulse is one Next.js 16 page and three small routes. There is no database.

```mermaid
flowchart LR
  demo["Demo market<br>src/market/demo.ts"] --> desk["Desk<br>src/ui"]
  live["Live market<br>useLiveQuotes"] --> desk
  scenes["Blender scenes<br>film/"] -->|"one picture for each light"| film
  desk --> film["Film<br>src/film"]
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
| `src/film/`   | Puts the prices in a scene and moves its lights                           |
| `film/`       | The scenes, as scripts for Blender. The app does not need them to run     |
| `src/ui/`     | What is on the screen. It does not know which market it shows             |

## Why it works this way

**Simulated prices come from a formula.** `demoPrice(symbol, time)` adds waves of noise that depend only on the company and the moment. The server, every visitor and yesterday's chart agree, and nothing is stored or sent. Each company has its own nerve, and sometimes an hour of storm, so the film has calm and stormy scenes.

**The browser asks every 15 seconds instead of keeping a stream open.** A stream would hold a server function for each visitor. With requests, the CDN gives the same answer to everybody who asks for the same symbols, and the key's limit lasts longer.

**The Finnhub key never leaves the server.** Only `src/market/finnhub.ts` reads it, and `server-only` breaks the build if the browser code imports that file. The key goes in a header, because addresses end up in logs. The routes accept only valid symbols, and each server instance makes at most 50 calls a minute.

**The page is made for each visit.** `proxy.ts` gives it a new nonce, so the browser runs only our scripts. This also lets the server send the current prices and the chosen color, so nothing flashes.

**There is no push from a server.** Version 1 had routes that accepted any push subscription without knowing who sent it, and kept them in memory. A notice now comes from the open page. To get one with the page closed, the app would need accounts and a job that watches the prices.

**The film is made of photographs of light.** A browser cannot trace light in real time with this quality, and a video could not show live prices. So Blender renders each scene once, with one picture for each group of lights: the room, the small lamps, the screens, the alarm and the sun. Light adds up, so `src/film/shaders.ts` can add the pictures with any power and color, in linear light, and the result is still correct. That is how the sun can rise in a scene that was rendered before. A last picture says where the window, the glass of the screens and the near things are, for the sky, the charts and the movement of the camera.

**The charts of the film are a drawing on a grid.** Blender exports where each screen is, as a grid of points with the curve of its glass. The app draws the charts in one canvas and the graphics card bends them into place. The same grid says which price is under the finger.

**The film is an extra and not a condition.** The scene is a picture for a screen reader, so the page also has the prices as text, the line as a slider and a field, and all the controls as HTML. Without WebGL 2, the page keeps a still picture and offers the work view. With reduced motion, the camera and the light rest, and a crossing only blinks.

**It plays at 24 pictures a second.** Films do, and it uses less than half of the battery. While a person drags the line, it follows the finger at the full speed of the screen. A slow computer gets a less sharp picture, and one without a graphics card gets a picture every second, so the page always answers.

## Design rules

These are for the work view. The film has its own colors for each era, in `src/film/stocks.ts`.

- Magenta is only for what the person marks: the line, its price and its button.
- Blue is only for the distance to the line: 0.5%, 1.5% and 3%. The list and the chart use the same limits, from `DEPTHS`.
- Up and down have an arrow and a word for screen readers, not a color.
- What is simulated says so on the screen.
- What belongs to the water is in italics, as on a nautical chart.
