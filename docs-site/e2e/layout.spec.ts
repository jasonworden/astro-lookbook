import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { DEMOS } from '../scripts/demos.mjs';
import { expectNoSidewaysScroll } from './helpers';

const WIDTHS = [320, 390, 768, 1280];
const NOWHERE = '/no-such-page/';

/** Every page of the site. */
const pages = [
  ...readFileSync(new URL('../dist/sitemap-0.xml', import.meta.url), 'utf8').matchAll(
    /<loc>([^<]+)/g,
  ),
].map(([, address = '']) => new URL(address).pathname);
if (pages.length === 0) throw new Error('The sitemap names no page.');

/** Everything that goes wrong on the page from now on, apart from its own address being unknown. */
function faultsOf(page: Page): string[] {
  const faults: string[] = [];
  const isItself = (address: string) => new URL(address).pathname === NOWHERE;
  page.on('pageerror', ({ message }) => faults.push(message));
  page.on('console', (message) => {
    if (message.type() !== 'error' && message.type() !== 'warning') return;
    if (!isItself(message.location().url || page.url())) faults.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400 && !isItself(response.url())) {
      faults.push(`${response.status()} ${response.url()}`);
    }
  });
  page.on('requestfailed', (request) => {
    // Going on to the next width ends what the page still loads.
    if (request.failure()?.errorText !== 'net::ERR_ABORTED') faults.push(request.url());
  });
  return faults;
}

for (const path of [...pages, NOWHERE]) {
  test(`${path} fits at every width, and nothing goes wrong`, async ({ page }) => {
    const faults = faultsOf(page);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await expectNoSidewaysScroll(page);
    }
    // What loads late, such as the pictures further down.
    await page.keyboard.press('End');
    await page.waitForLoadState('networkidle');
    expect(faults).toEqual([]);
  });
}

for (const { name } of DEMOS) {
  test(`the ${name} demo loads everything it asks for`, async ({ page, baseURL }) => {
    const faults = faultsOf(page);
    // It's a site of its own, so nothing may come from this one or from elsewhere.
    const outside: string[] = [];
    page.on('request', (request) => {
      const { origin, pathname } = new URL(request.url());
      if (origin !== baseURL || !pathname.startsWith(`/examples/${name}/`)) {
        outside.push(request.url());
      }
    });
    for (const path of ['', 'style-guide/']) {
      await page.goto(`/examples/${name}/${path}`, { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    }
    expect(faults).toEqual([]);
    expect(outside).toEqual([]);
  });
}
