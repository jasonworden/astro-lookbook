// @vitest-environment node
// scripts/ci-scope.mjs says which files the site doesn't read, and CI skips its checks for those. This
// is here, and not beside that script, because a change to the site alone runs only the site's tests.
import { expect, it } from 'vitest';
import { scope } from '../../scripts/ci-scope.mjs';
import { DEMOS } from '../scripts/demos.mjs';
import { PAGES } from '../src/content-sync/manifest';

it.each([
  ...PAGES.map(({ source }) => source),
  ...DEMOS.map(({ from }) => `examples/${from}/package.json`),
])('is checked when %s changes', (path) => {
  expect(scope([path]).site).toBe(true);
});
