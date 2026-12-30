import { expect, type Page, test } from '@playwright/test';
import { DESKTOP, DOCS, HOME, PHONE, restPointer } from './helpers';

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

test('shows the sun in the light theme and the moon in the dark one', async ({ page }) => {
  await page.goto(DOCS);
  await expect(toggle(page).locator('.sun')).toBeVisible();
  await expect(toggle(page).locator('.moon')).toBeHidden();
  await toggle(page).click();
  await expect(toggle(page).locator('.sun')).toBeHidden();
  await expect(toggle(page).locator('.moon')).toBeVisible();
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
