import { defineConfig, devices } from '@playwright/test'

const port = 3210

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  // Far from the server's time zone, to catch pages that change when they load.
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    timezoneId: 'Asia/Tokyo',
  },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'phone', use: devices['Pixel 7'] },
  ],
  webServer: {
    command: `pnpm start --port ${port}`,
    port,
    // Opens the live market. The tests answer in place of Finnhub.
    env: { FINNHUB_API_KEY: 'test' },
  },
})
