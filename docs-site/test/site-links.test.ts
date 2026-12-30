// @vitest-environment node
// The links to the site from npm, GitHub and the Claude Code plugin. A move to another domain has to
// change them all.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { FIRST_PAGE } from '../src/content-sync/manifest';
import { SITE } from '../src/site';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

it.each([
  ['packages/astro/package.json', FIRST_PAGE.astro],
  ['packages/vitepress/package.json', FIRST_PAGE.vitepress],
  ['packages/lookbooklet/package.json', '/'],
  ['.claude-plugin/plugin.json', '/agents/'],
])('%s has the site as its homepage', (file, page) => {
  expect(JSON.parse(read(file)).homepage).toBe(`${SITE}${page}`);
});

it.each([
  ['README.md', '/'],
  ['packages/astro/README.md', FIRST_PAGE.astro],
  ['packages/vitepress/README.md', FIRST_PAGE.vitepress],
  ['packages/lookbooklet/README.md', '/'],
])('%s links to the site', (file, page) => {
  expect(read(file)).toContain(`](${SITE}${page})`);
});
