import AxeBuilder from '@axe-core/playwright'
import { test as base, expect, type Page } from '@playwright/test'

/** Every test fails if the browser reports an error, such as a script that the policy blocks. */
const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(String(error)))
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      await use(errors)
      expect(errors).toEqual([])
    },
    { auto: true },
  ],
})

/** Most tests are about the work view. The film has its own at the end. */
const see = (page: Page, film: string) =>
  page.context().addCookies([{ name: 'film', value: film, url: 'http://localhost:3210' }])
test.beforeEach(({ page }) => see(page, 'work.cabin.1979.sun'))

const slider = (page: Page) => page.getByRole('slider')
const linePrice = async (page: Page) => Number(await slider(page).getAttribute('aria-valuenow'))

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no accessibility faults in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    await page.getByText('Read the prices in a table').click()
    await page.getByLabel('Watch another company').fill('a')
    await expect(page.getByRole('button', { name: /Lumarro/ })).toBeVisible()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  })
}

test('shows prices before any script runs', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false })
  await page.goto('/')
  await expect(page.getByRole('listitem').filter({ hasText: /Halyx Robotics: \$/ })).toBeAttached()
  await see(page, 'work.cabin.1979.sun')
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Halyx Robotics/ })).toBeVisible()
  await expect(page.locator('.price')).toBeAttached()
})

test('fits in a very narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await expect(slider(page)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('drags the line', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText(/from your line/)).toBeVisible()
  await slider(page).scrollIntoViewIfNeeded()
  const before = await linePrice(page)
  const box = await slider(page).boundingBox()
  if (!box) throw new Error('The line is not on the screen')
  const [x, y] = [box.x + box.width - 20, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y - 15, { steps: 4 })
  await page.mouse.up()
  expect(await linePrice(page)).toBeGreaterThan(before)
  await expect(page.getByLabel(/Your line, in dollars/)).toHaveValue(
    (await linePrice(page)).toFixed(2),
  )
  await page.reload()
  expect(await linePrice(page)).toBeGreaterThan(before)
})

test('moves the line with the keyboard', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText(/from your line/)).toBeVisible()
  const before = await linePrice(page)
  await slider(page).focus()
  await page.keyboard.press('ArrowUp')
  expect(await linePrice(page)).toBeGreaterThan(before)
  await expect(slider(page)).toBeFocused()
})

test('tells when a price crosses the line', async ({ page }) => {
  await page.addInitScript(() => {
    const line = { price: 1, side: 'above', crossedAt: null }
    localStorage.setItem(
      'stockpulse:demo',
      JSON.stringify([{ symbol: 'HLYX', name: 'Halyx Robotics', line }]),
    )
  })
  await page.goto('/')
  await expect(page.getByRole('status').first()).toHaveText(
    'Halyx Robotics crossed your line of $1.00.',
  )
  await expect(page.getByText('Crossed', { exact: true })).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('shows an hour, a day and a week', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText(/from your line/)).toBeVisible()
  for (const range of ['Day', 'Week', 'Hour']) {
    await page.getByRole('radio', { name: range }).check()
    await expect(page.locator('.tick.middle').nth(2)).toBeVisible()
  }
})

test('remembers the color, and the server already sends it', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch between light and dark' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const html = await (await page.request.get('/')).text()
  expect(html).toContain('data-theme="dark"')
})

test('works without a connection after the first visit', async ({ page, context, errors }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  // The second visit goes through the worker, which saves the page and its files.
  await page.reload()
  await page.waitForLoadState('networkidle')
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText(/from your line/)).toBeVisible()
  // The browser reports what it could not load ahead of time, such as the live market.
  expect(errors.filter((error) => !error.includes('ERR_INTERNET_DISCONNECTED'))).toEqual([])
  errors.length = 0
})

test('shows the live market', async ({ page }) => {
  await page.route('**/api/quotes?*', (route) =>
    route.fulfill({ json: { AAPL: { price: 210, reference: 200, time: Date.now() } } }),
  )
  await page.route('**/api/search?*', (route) =>
    route.fulfill({ json: [{ symbol: 'NFLX', name: 'NETFLIX INC' }] }),
  )
  await page.goto('/')
  await page.getByRole('link', { name: 'Live' }).click()
  await expect(page.locator('.figurePrice')).toHaveText('$210.00')
  await expect(page.getByText(/The chart starts when you open this page/)).toBeVisible()
  await page.getByLabel('Watch another company').fill('netflix')
  await expect(page.getByRole('button', { name: 'NETFLIX INC NFLX' })).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('explains a wrong address', async ({ page, errors }) => {
  await page.goto('/nothing')
  await expect(page.getByRole('link', { name: 'Go to your prices' })).toBeVisible()
  // The browser itself reports the 404.
  errors.length = 0
})

test('answers with its headers and its health', async ({ request }) => {
  const page = await request.get('/')
  expect(page.headers()['content-security-policy']).toContain("'strict-dynamic'")
  expect(page.headers()['x-powered-by']).toBeUndefined()
  expect(await (await request.get('/api/health')).json()).toEqual({
    status: 'ok',
    liveMarket: true,
  })
  expect((await request.get('/api/quotes?symbols=../x')).status()).toBe(400)
})

test.describe('film', () => {
  const film = (page: Page) => page.locator('canvas[data-ready]')

  for (const scene of ['cabin', 'control', 'ship', 'station']) {
    test(`plays in the ${scene}`, async ({ page }) => {
      await see(page, `film.${scene}.1979.sun`)
      await page.goto('/')
      await expect(film(page)).toBeVisible({ timeout: 20_000 })
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    })
  }

  test('moves the line in the scene, with the hand and with the keys', async ({ page }) => {
    await see(page, 'film.cabin.1979.sun')
    await page.goto('/')
    await expect(film(page)).toBeVisible({ timeout: 20_000 })
    const before = await linePrice(page)
    const box = await slider(page).boundingBox()
    if (!box) throw new Error('The line is not in the scene')
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + 30, { steps: 4 })
    // The line stays under the finger, whatever the scale of the prices is.
    await expect
      .poll(async () => {
        const now = await slider(page).boundingBox()
        return now ? Math.abs(now.y + now.height / 2 - (y + 30)) : 99
      })
      .toBeLessThan(5)
    await page.mouse.up()
    await expect.poll(() => linePrice(page)).toBeLessThan(before)
    const dragged = await linePrice(page)
    await slider(page).press('ArrowUp')
    expect(await linePrice(page)).toBeGreaterThan(dragged)
  })

  test('changes the scene and the era, and keeps them', async ({ page }) => {
    await see(page, 'film.cabin.1979.sun')
    await page.goto('/')
    await page.getByRole('radio', { name: 'Ship' }).check()
    await page.getByRole('radio', { name: '1968' }).check()
    await expect(film(page)).toBeVisible({ timeout: 20_000 })
    await page.reload()
    await expect(page.getByRole('radio', { name: 'Ship' })).toBeChecked()
    await expect(page.getByRole('radio', { name: '1968' })).toBeChecked()
  })

  test('fits in a very narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await see(page, 'film.cabin.1979.sun')
    await page.goto('/')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  })
})
