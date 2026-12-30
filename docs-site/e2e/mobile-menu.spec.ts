import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import {
  boxOf,
  DOCS,
  expectNoSidewaysScroll,
  HOME,
  openPage,
  PHONE,
  restPointer,
  searchDialog,
  showsFocus,
  styleOf,
} from './helpers';

const button = (page: Page) => page.getByRole('button', { name: 'Menu' });
const menu = (page: Page) => page.locator('#starlight__sidebar');

test.use({ viewport: PHONE });

test('has the kit switch, the pages, the links and the theme switch', async ({ page }) => {
  await openPage(page, DOCS);
  await expect(menu(page)).toBeHidden();
  await button(page).click();
  await expect(menu(page)).toBeVisible();
  await expect(menu(page).getByRole('group', { name: 'Docs for' })).toBeInViewport();
  for (const [name, href] of [
    ['What goes on the page', DOCS],
    ['Docs', '/docs/astro/'],
    ['Agents', '/agents/'],
    ['npm', 'https://www.npmjs.com/package/lookbooklet'],
    ['GitHub', 'https://github.com/jasonworden/lookbooklet'],
  ] as const) {
    const link = menu(page).getByRole('link', { name, exact: true });
    await expect(link).toHaveAttribute('href', href);
  }
  await expect(menu(page).getByRole('switch', { name: 'Dark theme' })).toBeVisible();
  await expectNoSidewaysScroll(page);
});

const closings: Record<string, (page: Page) => Promise<void>> = {
  Escape: (page) => page.keyboard.press('Escape'),
  'its button': (page) => button(page).click(),
  // The menu covers all of the page below the header.
  'a click outside': (page) => page.mouse.click(4, 4),
};
for (const [name, close] of Object.entries(closings)) {
  test(`opened with the pointer, ${name} closes it and leaves its button as it was`, async ({
    page,
  }) => {
    await openPage(page, DOCS);
    await restPointer(page);
    const before = await styleOf(button(page));
    await button(page).click();
    await expect(menu(page)).toBeVisible();
    await close(page);
    await expect(menu(page)).toBeHidden();
    await expect(button(page)).toBeFocused();
    await expect.poll(() => showsFocus(page)).toBe(false);
    await restPointer(page);
    expect(await styleOf(button(page))).toEqual(before);
  });
}

test('opened with the keyboard, Escape leaves focus in view on its button', async ({ page }) => {
  await openPage(page, DOCS);
  await button(page).focus();
  await page.keyboard.press('Enter');
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeHidden();
  await expect(button(page)).toBeFocused();
  expect(await showsFocus(page)).toBe(true);
});

test('search opens over the menu, which is then gone', async ({ page }) => {
  await openPage(page, DOCS);
  await button(page).click();
  await page.keyboard.press('ControlOrMeta+k');
  await expect(searchDialog(page)).toBeVisible();
  await expect(menu(page)).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(searchDialog(page)).toBeHidden();
  // The page behind works again.
  await expect(page.locator('.main-frame')).not.toHaveAttribute('inert');
  // The browser says that the dialog closed a moment after it's gone.
  await expect.poll(() => showsFocus(page)).toBe(false);
});

for (const [name, narrow, wide] of [
  ['a wider window', PHONE, { width: 1000, height: 844 }],
  ['a turned phone', { width: 412, height: 915 }, { width: 915, height: 412 }],
] as const) {
  test(`${name} with the menu open leaves the page as it was`, async ({ page }) => {
    await page.setViewportSize(narrow);
    await openPage(page, DOCS);
    await button(page).click();
    await expect(page.locator('.main-frame')).toHaveAttribute('inert');
    await page.setViewportSize(wide);
    await expect(page.locator('.main-frame')).not.toHaveAttribute('inert');
    await expect(page.locator('.sl-skip-link')).not.toHaveAttribute('inert');
    // Its button is hidden now, and has a ring for the keyboard when it's back.
    await expect(page.locator('[data-quiet-focus]')).toHaveCount(0);
    await page.setViewportSize(narrow);
    await expect(menu(page)).toBeHidden();
    await expect(page.locator('.main-frame')).not.toHaveAttribute('inert');
    await button(page).click();
    await expect(menu(page)).toBeVisible();
  });
}

test("closed with Escape before the window gets wider, its button isn't left quiet", async ({
  page,
}) => {
  await openPage(page, DOCS);
  await button(page).click();
  await page.keyboard.press('Escape');
  await expect(button(page)).toBeFocused();
  // The page has heard that the menu closed.
  await expect(page.locator('.main-frame')).not.toHaveAttribute('inert');
  await expect(button(page)).toHaveAttribute('data-quiet-focus');
  // Chrome sends `blur` for a button that gets hidden. The HTML standard doesn't ask for it.
  await page.evaluate(() => {
    window.addEventListener('blur', (event) => event.stopImmediatePropagation(), true);
  });
  await page.setViewportSize({ width: 1000, height: 844 });
  await expect(button(page)).toBeHidden();
  await expect(page.locator('[data-quiet-focus]')).toHaveCount(0);
});

test('the menu is closed when its page comes back', async ({ page }) => {
  await openPage(page, DOCS);
  await button(page).click();
  await expect(page.locator('.main-frame')).toHaveAttribute('inert');
  // A browser that keeps the page for "Back" keeps it as it is after this. The tests' browsers don't.
  await page.evaluate(() =>
    dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })),
  );
  expect(
    await page.evaluate(() => [
      document.querySelector('#starlight__sidebar')?.matches(':popover-open'),
      document.querySelector('.main-frame')?.hasAttribute('inert'),
      document.querySelectorAll('[data-quiet-focus]').length,
    ]),
  ).toEqual([false, false, 0]);
});

test('a page with no sidebar has its links in the header, and no menu', async ({ page }) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of [HOME, '/examples/', '/docs/init/', '/no-such-page/']) {
      await page.goto(path);
      await expect(button(page)).toHaveCount(0);
      const header = page.locator('header.header');
      for (const name of ['Docs', 'Examples', 'Agents', 'npm', 'GitHub']) {
        await expect(header.getByRole('link', { name, exact: true })).toBeInViewport({ ratio: 1 });
      }
      await expect(header.getByRole('switch')).toBeInViewport({ ratio: 1 });
      // The logo and the icons, then the links.
      expect((await boxOf(header)).height, `${path} at ${width}px`).toBeLessThan(110);
    }
  }
});

test('is gone on a wider screen, where the sidebar is', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 800 });
  await openPage(page, DOCS);
  await expect(button(page)).toBeHidden();
  await expect(menu(page)).toBeVisible();
  // The header has these there.
  await expect(menu(page).getByRole('switch')).toBeHidden();
});

for (const theme of ['light', 'dark'] as const) {
  test(`axe finds nothing in it, ${theme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openPage(page, DOCS);
    await button(page).click();
    const { violations } = await new AxeBuilder({ page }).include('nav.sidebar').analyze();
    expect(violations).toEqual([]);
  });
}
