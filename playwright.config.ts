import { chromium, defineConfig, devices } from '@playwright/test'
import { existsSync } from 'node:fs'

const port = Number(process.env.VITE_PORT ?? 5277)
const baseURL = `http://127.0.0.1:${port}`

function resolveChannel(): string | undefined {
  if (process.env.PW_CHANNEL) return process.env.PW_CHANNEL
  try {
    if (existsSync(chromium.executablePath())) return undefined
  } catch {
    // fall back to installed Chrome
  }
  return process.env.CI ? undefined : 'chrome'
}

/**
 * Playwright is used ONLY to test the Flower CRM user interface.
 * It never automates Instagram or any third-party website.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  use: {
    baseURL,
    launchOptions: { chromiumSandbox: true },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    viewport: { width: 1366, height: 768 },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1366, height: 768 },
        channel: resolveChannel(),
      },
    },
  ],
  webServer: {
    command: 'npm run dev',
    env: {VITE_PORT:String(port)},
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
