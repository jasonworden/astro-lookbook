import { expect, test } from '@playwright/test';
import {
  boxOf,
  DESKTOP,
  DOCS,
  expectNoSidewaysScroll,
  HOME,
  openPage,
  PHONE,
  searchButton,
} from './helpers';

const LINKS = [
  ['Docs', '/docs/astro/'],
  ['Examples', '/examples/'],
  ['Agents', '/agents/'],
  ['npm', 'https://www.npmjs.com/package/lookbooklet'],
  ['GitHub', 'https://github.com/jasonworden/lookbooklet'],
] as const;

for (const path of [HOME, DOCS, '/docs/init/', '/agents/', '/no-such-page/']) {
  test(`has the logo, the links and the theme switch on ${path}`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(path);
    const header = page.locator('header.header');
    await expect(header.getByRole('link', { name: 'lookbooklet, home' })).toHaveAttribute(
      'href',
      '/',
    );
    for (const [name, href] of LINKS) {
      const link = header.getByRole('link', { name, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', href);
    }
    await expect(header.getByRole('switch', { name: 'Dark theme' })).toBeVisible();
  });
}

test('"Docs" leads to the docs of the kit that the page is about', async ({ page }) => {
  for (const [path, docs] of [
    ['/docs/vitepress/', '/docs/vitepress/'],
    ['/docs/vitepress/themes/', '/docs/vitepress/'],
    ['/docs/astro/themes/', '/docs/astro/'],
    ['/docs/init/', '/docs/astro/'],
    ['/examples/', '/docs/astro/'],
  ] as const) {
    await page.goto(path);
    // In the header, and in the phone's menu or the footer.
    const links = page
      .locator('header.header, .menu-end, footer.site-footer')
      .getByRole('link', { name: 'Docs', exact: true, includeHidden: true });
    expect(await links.count(), path).toBe(path === '/docs/init/' ? 1 : 2);
    for (const link of await links.all()) await expect(link).toHaveAttribute('href', docs);
  }
});

test('marks the part of the site that the page is in', async ({ page }) => {
  await page.goto(DOCS);
  await expect(page.locator('header.header [aria-current]')).toHaveText('Docs');
  await page.goto('/agents/');
  await expect(page.locator('header.header [aria-current]')).toHaveText('Agents');
  await page.goto(HOME);
  await expect(page.locator('header.header [aria-current]')).toHaveCount(0);
});

test('search is a box on docs pages, and an icon on the others', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  for (const path of [DOCS, '/docs/init/']) {
    await openPage(page, path);
    expect((await boxOf(searchButton(page))).width, path).toBe(240);
    await expect(searchButton(page).locator('> kbd')).toBeVisible();
  }
  for (const path of [HOME, '/examples/']) {
    await openPage(page, path);
    const box = await boxOf(searchButton(page));
    expect([box.width, box.height], path).toEqual([44, 44]);
  }
});

for (const width of [320, 390, 768, 1024, 1280, 1920]) {
  test(`nothing in the header touches or leaves the page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of [HOME, DOCS, '/docs/init/', '/agents/']) {
      await openPage(page, path);
      await expectNoSidewaysScroll(page);
      const parts = page
        .locator('header.header')
        .locator('a, button:not(dialog *)')
        .or(page.locator('.sl-menu-button'));
      const boxes = [];
      for (const part of await parts.all()) {
        if (await part.isVisible()) boxes.push(await boxOf(part));
      }
      expect(boxes.length, path).toBeGreaterThan(2);
      for (const box of boxes) {
        expect(box.x, path).toBeGreaterThanOrEqual(0);
        expect(box.right, path).toBeLessThanOrEqual(width);
        const hit = boxes.filter(
          (other) =>
            other !== box &&
            other.x < box.right - 0.5 &&
            box.x < other.right - 0.5 &&
            other.y < box.bottom - 0.5 &&
            box.y < other.bottom - 0.5,
        );
        expect(hit, path).toEqual([]);
      }
    }
  });
}

test('stays in view over the docs, and scrolls away on a page with no sidebar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 300 });
  for (const [path, stays] of [
    [DOCS, true],
    [HOME, false],
  ] as const) {
    await page.goto(path);
    await page.evaluate(() => scrollTo({ top: 200, behavior: 'instant' }));
    const { y } = await boxOf(page.locator('header.header'));
    expect(y).toBe(stays ? 0 : -200);
  }
});

test('a link to a heading leaves it below the header', async ({ page }) => {
  for (const viewport of [DESKTOP, { width: 768, height: 800 }, PHONE]) {
    await page.setViewportSize(viewport);
    await page.goto(DOCS);
    const heading = page.locator('.sl-markdown-content h2').nth(2);
    await page.goto(`${DOCS}#${await heading.getAttribute('id')}`);
    await expect(heading).toBeInViewport();
    const cover = await page.evaluate(() =>
      Math.max(
        ...[...document.querySelectorAll('header.header, mobile-starlight-toc nav')]
          .map((part) => part.getBoundingClientRect())
          .filter(({ height }) => height > 0)
          .map(({ bottom }) => bottom),
      ),
    );
    expect((await boxOf(heading)).y).toBeGreaterThanOrEqual(cover);
  }
});
