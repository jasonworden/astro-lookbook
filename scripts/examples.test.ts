// @vitest-environment node
// "VitePress 1 and 2" in CONTRIBUTING.md says why these are copies.
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const folder = (name: string) => new URL(`../examples/${name}/`, import.meta.url);

/** The files of an example that VitePress reads by their real path: its pages, config and theme. */
function files(name: string): Record<string, string> {
  const paths = readdirSync(folder(name), { recursive: true })
    .map((path) => String(path).replaceAll('\\', '/'))
    .filter((path) => !/(^|\/)(node_modules|dist|cache|\.temp|e2e)\//.test(path))
    .filter((path) => /\.md$|^\.vitepress\/(config|theme\/index)\.ts$/.test(path));
  return Object.fromEntries(
    paths.sort().map((path) => [path, readFileSync(new URL(path, folder(name)), 'utf-8')]),
  );
}

it('has the same pages and config in both VitePress examples', () => {
  const first = files('vitepress');
  expect(Object.keys(first).length).toBeGreaterThan(10);
  expect(files('vitepress-2')).toEqual(first);
});

// Astro gives the `base` as it's written in the config, and people leave out the slash at its end.
it.each(['basic', 'one-theme', 'starlight'])(
  'starts the links of the %s example with its base, with or without a slash at the end',
  async (name) => {
    for (const [base, start] of [
      ['/', '/'],
      ['/shop', '/shop/'],
      ['/shop/', '/shop/'],
    ] as const) {
      vi.stubEnv('BASE_URL', base);
      vi.resetModules();
      const site = await import(new URL('src/site.ts', folder(name)).href);
      expect(site.base, base).toBe(start);
    }
  },
);
