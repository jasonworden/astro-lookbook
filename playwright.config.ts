import { defineConfig, devices } from '@playwright/test';

// Each example is built as the tests start, then served. Not Astro's or VitePress's own ports, so a
// running dev server is never tested by mistake.
// E2E_PORT is the first example's port, and the next examples take the ports after it.
const firstPort = Number(process.env.E2E_PORT || 4331);
const examples = ['basic', 'starlight', 'vitepress'].map((name, index) => ({
  name,
  port: firstPort + index,
  url: `http://localhost:${firstPort + index}`,
}));
/** The examples that the tests in e2e/ run against, besides their own. */
const SHARED = examples.filter(({ name }) => name === 'basic' || name === 'vitepress');
/** The one that reads both of those, so it runs once. */
const PARITY = '**/parity.spec.ts';

const project = (name: string, testDir: string, baseURL: string) => ({
  name,
  testDir,
  use: { ...devices['Desktop Chrome'], baseURL },
});

export default defineConfig({
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // GitHub's runners have 4 cores, and Playwright would use half of them.
  ...(process.env.CI ? { workers: '100%' } : {}),
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    // Start every test in the light theme, whatever the machine's setting.
    colorScheme: 'light',
    trace: 'on-first-retry',
  },
  webServer: examples.map(({ name, port, url }) => ({
    // Astro 7 moves `astro preview` to the background when it detects a coding agent, which makes the
    // command exit at once. `--ignore-lock` keeps it in the foreground, where Playwright can stop it.
    command: `pnpm build && pnpm preview --port ${port}${name === 'vitepress' ? '' : ' --ignore-lock'}`,
    cwd: `examples/${name}`,
    url: `${url}/`,
    // A server that's already running would show an older build.
    reuseExistingServer: false,
  })),
  projects: [
    ...examples.map(({ name, url }) => project(name, `examples/${name}/e2e`, url)),
    ...SHARED.map(({ name, url }) => ({
      ...project(`${name}-shared`, 'e2e', url),
      testIgnore: PARITY,
    })),
    {
      name: 'parity',
      testDir: 'e2e',
      testMatch: PARITY,
      use: devices['Desktop Chrome'],
      metadata: Object.fromEntries(SHARED.map(({ name, url }) => [name, url])),
    },
    // These write their own pages, so they need no example.
    { name: 'vitepress-plugin', testDir: 'packages/vitepress/e2e', use: devices['Desktop Chrome'] },
  ],
});
