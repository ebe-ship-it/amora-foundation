import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3030';
const localChrome = process.env.AMORA_QA_CHROME;
const noChromeSandbox = process.env.AMORA_QA_DISPOSABLE_CONTAINER === 'true';
const crossBrowser = process.env.AMORA_QA_CROSS_BROWSER === 'true';

export default defineConfig({
  testDir: './qa/specs',
  forbidOnly: true,
  retries: 0,
  timeout: 25_000,
  fullyParallel: true,
  workers: 2,
  reporter: [['line'], ['junit', { outputFile: 'qa-results/playwright.xml' }]],
  outputDir: 'qa-results/playwright',
  use: {
    baseURL,
    headless: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    screenshot: 'off',
    trace: 'off',
    video: 'off',
    // No non-loopback browser egress. The real member/treasurer flows use isolated Supabase in CI.
    proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1,localhost' },
  },
  webServer: {
    command: 'node deploy/preview.mjs',
    url: baseURL + '/',
    env: {
      AMORA_PORT: '3030',
      AMORA_LISTEN_HOST: '127.0.0.1',
      SUPABASE_URL: 'http://127.0.0.1:54321',
      SUPABASE_PUBLISHABLE_KEY: 'fixture-public-key-not-usable-on-production',
      AMORA_SESSION_KEY: 'fixture-key-no-production-access-rotate-for-real',
    },
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { executablePath: localChrome, chromiumSandbox: !noChromeSandbox },
      },
    },
    {
      name: 'chromium-mobile',
      use: {
        ...devices['Pixel 7'],
        launchOptions: { executablePath: localChrome, chromiumSandbox: !noChromeSandbox },
      },
    },
    ...(crossBrowser ? [
      { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'] } },
      { name: 'webkit-mobile', use: { ...devices['iPhone 14'] } },
    ] : []),
  ],
});
