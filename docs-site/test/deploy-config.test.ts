// @vitest-environment node
// What wrangler and Cloudflare read when the site is deployed: "Docs site" in CONTRIBUTING.md.
import { readFileSync } from 'node:fs';
import { parseConfigFileTextToJson } from 'typescript';
import { expect, it } from 'vitest';
import { FIRST_PAGE } from '../src/content-sync/manifest';
import { SITE } from '../src/site';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const { config } = parseConfigFileTextToJson('wrangler.jsonc', read('wrangler.jsonc'));

it("deploys to the site's address, and to no other", () => {
  expect(config.routes).toEqual([{ pattern: new URL(SITE).host, custom_domain: true }]);
  expect(config.workers_dev).toBe(false);
  expect(config.preview_urls).toBe(false);
});

it('deploys only the built site', () => {
  expect(config.assets).toEqual({
    directory: './docs-site/dist',
    not_found_handling: '404-page',
  });
  expect(config).not.toHaveProperty('main');
});

it('pins wrangler, which deploys', () => {
  expect(JSON.parse(read('package.json')).devDependencies.wrangler).toMatch(/^\d+\.\d+\.\d+$/);
});

it('is checked by the same command here and in CI, which sends Cloudflare nothing', () => {
  const { scripts } = JSON.parse(read('package.json'));
  // With `send_metrics: false` in wrangler.jsonc instead, wrangler still sends some of its usage data.
  expect(scripts['site:deploy:check']).toBe(
    'WRANGLER_SEND_METRICS=false wrangler deploy --dry-run',
  );
  expect(scripts.verify).toContain('pnpm site:build && pnpm site:deploy:check');
});

it('sends /docs to the first page, and an old address to the new one', () => {
  const rules = read('docs-site/public/_redirects').trim().split('\n');
  expect(rules.filter((line) => !line.startsWith('#'))).toEqual([
    `/docs ${FIRST_PAGE.astro} 301`,
    `/docs/ ${FIRST_PAGE.astro} 301`,
    '/docs/init /docs/astro/init/ 301',
    '/docs/init/ /docs/astro/init/ 301',
  ]);
});
