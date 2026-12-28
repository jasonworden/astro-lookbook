import { defineConfig, devices } from '@playwright/test';

// Each example is built as the tests start, then served. Not Astro's own ports, so a running
// `astro dev` is never tested by mistake.
// E2E_PORT is the first example's port, and the next examples take the ports after it.
const firstPort = Number(process.env.E2E_PORT || 4331);
const examples = ['basic', 'starlight'].map((name, index) => ({ name, port: firstPort + index }));
/** The examples that the tests in e2e/ run against, besides their own. */
const SHARED = ['basic'];

const project = (name: string, testDir: string, port: number) => ({
  name,
  testDir,
  use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${port}` },
});

export default defineConfig({
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    // Start every test in the light theme, whatever the machine's setting.
    colorScheme: 'light',
    trace: 'on-first-retry',
  },
  // Astro 7 moves `astro preview` to the background when it detects a coding agent, which makes the
  // command exit at once. `--ignore-lock` keeps it in the foreground, where Playwright can stop it.
  webServer: examples.map(({ name, port }) => ({
    command: `pnpm build && pnpm preview --port ${port} --ignore-lock`,
    cwd: `examples/${name}`,
    url: `http://localhost:${port}/`,
    // A server that's already running would show an older build.
    reuseExistingServer: false,
  })),
  projects: [
    ...examples.map(({ name, port }) => project(name, `examples/${name}/e2e`, port)),
    ...examples
      .filter(({ name }) => SHARED.includes(name))
      .map(({ name, port }) => project(`${name}-shared`, 'e2e', port)),
    // These write their own pages, so they need no example.
    { name: 'vitepress-plugin', testDir: 'packages/vitepress/e2e', use: devices['Desktop Chrome'] },
  ],
});
