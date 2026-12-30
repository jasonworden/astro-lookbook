import { expect, type Page, test } from '@playwright/test';
import { boxOf, DESKTOP, DOCS, expectNoSidewaysScroll, HOME, PHONE } from './helpers';

const footer = (page: Page) => page.locator('footer.site-footer');
const pupils = (page: Page) =>
  page.locator('look-eyes .pupil').evaluateAll((all) =>
    all.map((pupil) => {
      const { x, width, y, height } = pupil.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    }),
  );

test('has the links, on a page with no sidebar', async ({ page }) => {
  await page.goto(HOME);
  for (const [name, href] of [
    ['Docs', '/docs/astro/'],
    ['Examples', '/examples/'],
    ['Agents', '/agents/'],
    ['Style guide', '/style-guide/'],
    ['Jason Worden', 'https://jasonworden.com'],
    ['GitHub', 'https://github.com/jasonworden/lookbooklet'],
    ['npm', 'https://www.npmjs.com/package/lookbooklet'],
    ['Report an issue', 'https://github.com/jasonworden/lookbooklet/issues'],
  ] as const) {
    await expect(footer(page).getByRole('link', { name, exact: true })).toHaveAttribute(
      'href',
      href,
    );
  }
});

for (const viewport of [
  DESKTOP,
  { width: 768, height: 1000 },
  PHONE,
  { width: 320, height: 700 },
]) {
  test(`reaches the edges and the bottom of the page at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const path of [HOME, '/agents/', '/no-such-page/']) {
      await page.goto(path);
      await expectNoSidewaysScroll(page);
      const box = await boxOf(footer(page));
      expect(box.x, path).toBe(0);
      expect(box.width, path).toBe(viewport.width);
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      expect(box.bottom, path).toBeCloseTo(height, 0);
      expect(height, path).toBeGreaterThanOrEqual(viewport.height);
    }
  });
}

test('the eyes follow the pointer', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto(HOME);
  await footer(page).scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollTo({ top: 9999, behavior: 'instant' }));
  // They follow it from when they're on the screen, which the browser says a moment later.
  const eyes = page.locator('look-eyes .eye').first();
  await expect
    .poll(async () => {
      await page.mouse.move(21, 300);
      await page.mouse.move(20, 300);
      return eyes.getAttribute('style');
    })
    .toContain('--look-x');
  await page.waitForTimeout(300);
  const left = await pupils(page);
  await page.mouse.move(1260, 300, { steps: 4 });
  await page.waitForTimeout(300);
  const right = await pupils(page);
  for (const [index, pupil] of right.entries()) {
    expect(pupil.x).toBeGreaterThan((left[index]?.x ?? Infinity) + 20);
  }
});

test('the eyes stay still for someone who wants less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(DESKTOP);
  await page.goto(HOME);
  await page.evaluate(() => scrollTo({ top: 9999, behavior: 'instant' }));
  const before = await pupils(page);
  await page.mouse.move(20, 300);
  await page.mouse.move(1260, 300, { steps: 4 });
  await page.waitForTimeout(200);
  expect(await pupils(page)).toEqual(before);
});

test('the page about the command ends with the docs of both kits', async ({ page }) => {
  await page.goto('/docs/init/');
  const more = page.getByRole('navigation', { name: 'More docs' });
  for (const [name, href] of [
    ['Getting started with Astro', '/docs/astro/'],
    ['Getting started with VitePress', '/docs/vitepress/'],
  ] as const) {
    await expect(more.getByRole('link', { name, exact: true })).toHaveAttribute('href', href);
  }
});

test('a docs page ends with the next page, and the links about this one', async ({ page }) => {
  await page.goto(DOCS);
  await expect(footer(page)).toHaveCount(0);
  const main = page.getByRole('main');
  await expect(main.locator('a[rel="prev"]')).toHaveAttribute('href', '/docs/astro/starlight/');
  await expect(main.locator('a[rel="next"]')).toHaveAttribute('href', '/docs/astro/themes/');
  await expect(main.getByRole('link', { name: 'Edit this page' })).toHaveAttribute(
    'href',
    /\/edit\/main\/packages\/astro\/docs\/components\.md$/,
  );
  await expect(main.getByRole('link', { name: 'Report an issue' })).toBeVisible();
});
