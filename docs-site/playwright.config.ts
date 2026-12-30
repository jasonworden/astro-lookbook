import { defineConfig, devices } from '@playwright/test';

// Runs against the built site, so run `pnpm site:build` first. The root's playwright.config.ts has
// the tests of the kit and its examples, on the ports from E2E_PORT on. This is past those, with room
// for more examples.
const PORT = process.env.E2E_PORT ? Number(process.env.E2E_PORT) + 10 : 4491;
const url = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Every core on CI, as in the root's playwright.config.ts.
  ...(process.env.CI && { workers: '100%' }),
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: url,
    // Start every test in the light theme, whatever the machine's setting.
    colorScheme: 'light',
    trace: 'on-first-retry',
  },
  webServer: {
    // `--ignore-lock` keeps it in the foreground, where Playwright can stop it.
    command: `pnpm preview --port ${PORT} --ignore-lock`,
    url,
    // A server that's already running would show an older build.
    reuseExistingServer: false,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
