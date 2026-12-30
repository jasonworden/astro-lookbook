import { expect, type Page, test } from '@playwright/test';
import { boxOf, DESKTOP, DISC, DOCS, HOME, PHONE, restPointer } from './helpers';

const toggle = (page: Page) => page.locator('header.header').getByRole('switch');
const html = (page: Page) => page.locator('html');

test.use({ viewport: DESKTOP });

test('follows the system until it is pressed, then keeps the choice', async ({ page }) => {
  await page.goto(DOCS);
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'false');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'true');

  await toggle(page).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
  await page.goto(HOME);
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'false');
});

test('the page has its theme before anything is drawn', async ({ page }) => {
  await page.goto(DOCS);
  await toggle(page).click();
  // The theme at the moment that <body> starts, on each page from here on.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      observer.disconnect();
      Object.assign(window, { themeAtBody: document.documentElement.dataset['theme'] });
    }).observe(document, { childList: true, subtree: true });
  });
  for (const path of [DOCS, HOME, '/style-guide/']) {
    await page.goto(path);
    expect(await page.evaluate(() => Reflect.get(window, 'themeAtBody')), path).toBe('dark');
  }
});

test("a theme picked in the Starlight demo doesn't change this site's", async ({ page }) => {
  await page.goto(HOME);
  await page.evaluate(() => localStorage.setItem('starlight-theme', 'dark'));
  await page.goto(DOCS);
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
});

test('a theme picked in another tab changes this one', async ({ page, context }) => {
  await page.goto(DOCS);
  const other = await context.newPage();
  await other.setViewportSize(DESKTOP);
  await other.goto(HOME);
  await toggle(other).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'true');
});

for (const path of [DOCS, '/style-guide/']) {
  test(`${path} has the theme of now when it comes back`, async ({ page }) => {
    await page.goto(path);
    // What a browser says to a page that it kept for "Back". The tests' browsers keep none.
    const comeBack = () =>
      page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    // No `storage` event: a page that is kept hears nothing.
    await page.evaluate(() => localStorage.setItem('lookbooklet-theme', 'dark'));
    await expect(html(page)).toHaveAttribute('data-theme', 'light');
    await comeBack();
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
    await page.evaluate(() => localStorage.removeItem('lookbooklet-theme'));
    await comeBack();
    await expect(html(page)).toHaveAttribute('data-theme', 'light');
  });
}

test('works where the browser blocks storage', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await page.goto(DOCS);
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
  await toggle(page).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  expect(errors).toEqual([]);
});

test('works from the keyboard', async ({ page }) => {
  await page.goto(DOCS);
  await toggle(page).focus();
  await page.keyboard.press('Space');
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await page.keyboard.press('Enter');
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
});

for (const [theme, next, own, other] of [
  ['light', 'dark', 'sun', 'moon'],
  ['dark', 'light', 'moon', 'sun'],
] as const) {
  test(`shows the ${own} in the ${theme} theme, and the ${other} under a mouse`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto(DOCS);
    const button = toggle(page);
    const disc = button.locator('.disc');
    await expect(disc).toHaveCSS('r', DISC[own]);
    await button.hover();
    await expect(disc).toHaveCSS('r', DISC[other]);
    await expect(button.locator('svg')).toHaveCSS('color', 'rgb(255, 208, 46)');

    // A click makes that icon the new theme's own, until the pointer has left and come back.
    await button.click();
    await expect(html(page)).toHaveAttribute('data-theme', next);
    const box = await boxOf(button);
    await page.mouse.move(box.x + box.width / 2 + 4, box.y + box.height / 2, { steps: 3 });
    await expect(disc).toHaveCSS('r', DISC[other]);
    await expect(button.locator('svg')).toHaveCSS('color', 'rgb(255, 255, 255)');
    await restPointer(page);
    await button.hover();
    await expect(disc).toHaveCSS('r', DISC[own]);
  });
}

// The bar is violet behind the switch from 50rem over the docs, and from 68.75rem on the other pages.
for (const [path, width, color] of [
  [HOME, 640, 'rgb(28, 26, 23)'],
  [HOME, 800, 'rgb(28, 26, 23)'],
  [HOME, 1099, 'rgb(28, 26, 23)'],
  [HOME, 1100, 'rgb(255, 208, 46)'],
  [DOCS, 800, 'rgb(255, 208, 46)'],
] as const) {
  test(`shows against the bar under a mouse on ${path} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    // Or the color would be the one that it fades from.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    await toggle(page).hover();
    await expect(toggle(page)).toHaveAttribute('data-preview');
    await expect(toggle(page).locator('svg')).toHaveCSS('color', color);
  });
}

/** The radius of the disc in each frame after a press. */
const radiiAfterPress = (page: Page) =>
  toggle(page).evaluate(async (button: HTMLElement) => {
    const disc = button.querySelector('.disc')!;
    const radii: number[] = [];
    button.click();
    const start = performance.now();
    while (performance.now() - start < 700) {
      await new Promise(requestAnimationFrame);
      radii.push(parseFloat(getComputedStyle(disc).getPropertyValue('r')));
    }
    return radii;
  });

test('the sun turns into the moon, and does it at once for less motion', async ({ page }) => {
  await page.goto(DOCS);
  const moving = await radiiAfterPress(page);
  expect(moving.some((radius) => radius > 6 && radius < 9)).toBe(true);
  expect(moving.at(-1)).toBe(9);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(new Set(await radiiAfterPress(page))).toEqual(new Set([6]));
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true });

  test("a tap doesn't show the other icon first", async ({ page }) => {
    await page.goto(DOCS);
    await toggle(page).evaluate((button) => {
      new MutationObserver(() => button.setAttribute('data-previewed', '')).observe(button, {
        attributeFilter: ['data-preview'],
      });
    });
    await toggle(page).tap();
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
    await expect(toggle(page).locator('.disc')).toHaveCSS('r', DISC.moon);
    await expect(toggle(page)).not.toHaveAttribute('data-previewed');
  });
});

test("the phone menu's switch and the header's agree", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto(DOCS);
  await page.getByRole('button', { name: 'Menu' }).click();
  const inMenu = page.locator('#starlight__sidebar').getByRole('switch');
  await inMenu.click();
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await expect(inMenu).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await page.setViewportSize(DESKTOP);
  await restPointer(page);
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'true');
});

const SITE_PAGES = [HOME, '/examples/', '/agents/', '/theme-authors/', '/no-such-page/'];
const scrollTo = (page: Page, top: number) =>
  page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), top);

for (const width of [800, 1024, 1280, 1440, 1920]) {
  test(`waits in the corner while the header is out of view at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 400 });
    // So that each box is where it stays.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const path of SITE_PAGES) {
      await page.goto(path);
      const inHeader = await boxOf(toggle(page));
      await scrollTo(page, 300);
      await expect(toggle(page), path).toBeInViewport({ ratio: 1 });
      const box = await boxOf(toggle(page));
      expect(box.width, path).toBeGreaterThanOrEqual(36);
      expect(box.height, path).toBeGreaterThanOrEqual(36);
      expect(box.y, path).toBeLessThan(40);
      // In the page's margin, so it's never over the text.
      const margin = await page.evaluate(() => {
        const title = document.querySelector('h1')!;
        return title.getBoundingClientRect().left + parseFloat(getComputedStyle(title).paddingLeft);
      });
      expect(box.x, path).toBeGreaterThanOrEqual(width - margin);
      expect(box.right, path).toBeLessThanOrEqual(width);

      await scrollTo(page, 0);
      await expect.poll(() => boxOf(toggle(page)), path).toEqual(inHeader);
    }
  });
}

test('switches the theme from the corner, and stays there', async ({ page }) => {
  await page.goto(HOME);
  await scrollTo(page, 1000);
  await expect(toggle(page)).toBeInViewport({ ratio: 1 });
  await toggle(page).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await expect(toggle(page)).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => scrollY)).toBe(1000);
});

test('stays in the header over the docs, and on a phone', async ({ page }) => {
  await page.goto(DOCS);
  const before = await boxOf(toggle(page));
  await scrollTo(page, 1000);
  expect(await boxOf(toggle(page))).toEqual(before);

  await page.setViewportSize(PHONE);
  await page.goto(HOME);
  await scrollTo(page, 1000);
  await expect(page.locator('.bar')).toHaveAttribute('data-gone');
  await expect(toggle(page)).not.toBeInViewport();
});
