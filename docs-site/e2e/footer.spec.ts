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

test('a docs page ends with the next page, and the links about this one', async ({ page }) => {
  await page.goto(DOCS);
  const main = page.getByRole('main');
  await expect(main.locator('a[rel="prev"]')).toHaveAttribute('href', '/docs/astro/starlight/');
  await expect(main.locator('a[rel="next"]')).toHaveAttribute('href', '/docs/astro/themes/');
  await expect(main.getByRole('link', { name: 'Edit this page' })).toHaveAttribute(
    'href',
    /\/edit\/main\/packages\/astro\/docs\/components\.md$/,
  );
  await expect(main.getByRole('link', { name: 'Report an issue' })).toBeVisible();
});

const docsFooter = (page: Page) => page.locator('.docs-footer');

test('every docs page has a small footer, and no other page does', async ({ page }) => {
  for (const path of [DOCS, '/docs/astro/', '/docs/vitepress/limits/', '/docs/vitepress/init/']) {
    await page.goto(path);
    await expect(docsFooter(page), path).toBeVisible();
  }
  for (const [name, href] of [
    ['lookbooklet, home', '/'],
    ['Made by Jason Worden', 'https://jasonworden.com'],
    ['MIT license', 'https://github.com/jasonworden/lookbooklet/blob/main/LICENSE'],
  ] as const) {
    await expect(docsFooter(page).getByRole('link', { name, exact: true })).toHaveAttribute(
      'href',
      href,
    );
  }
  await expect(docsFooter(page).getByRole('link')).toHaveCount(3);
  await page.goto(HOME);
  await expect(docsFooter(page)).toHaveCount(0);
});

for (const width of [320, 390, 768, 800, 1152, 1440]) {
  test(`a docs page's footer is one line, well below the page's own links, at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(DOCS);
    await page.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }));
    const back = page.getByRole('button', { name: 'Back to top' });
    await expect(back).toBeVisible();
    const box = await boxOf(docsFooter(page));
    const text = await boxOf(page.locator('.page-turn'));
    expect(box.x).toBe(text.x);
    expect(box.right).toBe(text.right);
    expect(box.y - text.bottom).toBeGreaterThanOrEqual(80);
    const middles = await docsFooter(page)
      .getByRole('link')
      .evaluateAll((all) =>
        all.map((link) => {
          const { y, height } = link.getBoundingClientRect();
          return Math.round(y + height / 2);
        }),
      );
    expect(new Set(middles).size).toBe(1);
    // At the end of the page, nothing to read or press is under the button.
    const button = await boxOf(back);
    for (const part of await docsFooter(page).getByRole('link').all()) {
      const { right, bottom } = await boxOf(part);
      expect(right <= button.x || bottom <= button.y).toBe(true);
    }
  });
}
