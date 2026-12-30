import { defineConfig, devices } from '@playwright/test';

// Each example is built as the tests start, then served. Not Astro's or VitePress's own ports, so a
// running dev server is never tested by mistake.
// E2E_PORT is the first example's port, and the next examples take the ports after it.
const firstPort = Number(process.env.E2E_PORT || 4331);
const names = [
  'basic',
  'starlight',
  'vitepress',
  'vitepress-2',
  'one-theme',
  'vitepress-one-theme',
];
const examples = names.map((name, index) => ({
  name,
  port: firstPort + index,
  url: `http://localhost:${firstPort + index}`,
}));
const isVitePress = (name: string) => name.startsWith('vitepress');
/** The two sites that have only a dark theme. */
const ONE_THEME = examples.filter(({ name }) => name.endsWith('one-theme'));
/** The examples that have tests of their own. */
const OWN = examples.filter((each) => !ONE_THEME.includes(each));
/** The examples that the tests in e2e/ run against, besides their own. */
const SHARED = OWN.filter(({ name }) => name !== 'starlight');
/** The tests for a site with one theme, which are the only ones that run against ONE_THEME. */
const ONE_THEME_TESTS = '**/one-theme.spec.ts';
/** The one that reads all of those, so it runs once. */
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
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    // Start every test in the light theme, whatever the machine's setting.
    colorScheme: 'light',
    trace: 'on-first-retry',
    // `vitepress preview` compresses each file again for each request, which took 5 times as long as
    // the rest of a page's load.
    extraHTTPHeaders: { 'accept-encoding': 'identity' },
  },
  webServer: examples.map(({ name, port, url }) => ({
    // Astro 7 moves `astro preview` to the background when it detects a coding agent, which makes the
    // command exit at once. `--ignore-lock` keeps it in the foreground, where Playwright can stop it.
    command: `pnpm build && pnpm preview --port ${port}${isVitePress(name) ? '' : ' --ignore-lock'}`,
    cwd: `examples/${name}`,
    url: `${url}/`,
    // A server that's already running would show an older build.
    reuseExistingServer: false,
  })),
  // CI runs these in two halves (`--shard`), which Playwright cuts by the number of tests, in this order.
  // The 87 quick ones of the plugin are first, with the slow ones of each example, so that both halves
  // take about as long. Compare the times of CI's `e2e` jobs after a big change.
  projects: [
    // These write their own pages, so they need no example.
    { name: 'vitepress-plugin', testDir: 'packages/vitepress/e2e', use: devices['Desktop Chrome'] },
    ...OWN.map(({ name, url }) =>
      project(name, `examples/${isVitePress(name) ? 'vitepress' : name}/e2e`, url),
    ),
    ...ONE_THEME.map(({ name, url }) => ({
      ...project(name, 'e2e', url),
      testMatch: ONE_THEME_TESTS,
    })),
    ...SHARED.map(({ name, url }) => ({
      ...project(`${name}-shared`, 'e2e', url),
      testIgnore: [PARITY, ONE_THEME_TESTS],
    })),
    {
      name: 'parity',
      testDir: 'e2e',
      testMatch: PARITY,
      use: devices['Desktop Chrome'],
      metadata: Object.fromEntries([...SHARED, ...ONE_THEME].map(({ name, url }) => [name, url])),
    },
  ],
});
