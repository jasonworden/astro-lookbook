// @vitest-environment node
// "VitePress 1 and 2" in CONTRIBUTING.md says why these are copies.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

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
