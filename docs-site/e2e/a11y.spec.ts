import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { DESKTOP, DOCS, HOME, openPage, PHONE, searchButton, searchDialog } from './helpers';

// Whole pages, one of each kind. The specs of the parts have what only shows after a click, and
// style-guide.spec.ts has /style-guide/.

const PATHS = [
  HOME,
  DOCS,
  '/docs/vitepress/',
  '/docs/astro/init/',
  '/agents/',
  '/theme-authors/',
  '/examples/',
  '/no-such-page/',
];

/** Expressive Code makes long blocks of code a stop for the Tab key once the page is idle. */
const codeIsReady = (page: Page) =>
  page.waitForFunction(() =>
    [...document.querySelectorAll('pre')].every(
      (pre) => pre.scrollWidth <= pre.clientWidth || pre.tabIndex === 0,
    ),
  );

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme });

    for (const path of PATHS) {
      for (const { width } of [DESKTOP, { width: 768 }, PHONE]) {
        test(`axe finds nothing on ${path} at ${width}px`, async ({ page }) => {
          await page.setViewportSize({ width, height: 800 });
          await openPage(page, path);
          await codeIsReady(page);
          expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
        });
      }
    }

    for (const viewport of [DESKTOP, PHONE]) {
      for (const path of [HOME, DOCS]) {
        test(`axe finds nothing on ${path} with search open at ${viewport.width}px`, async ({
          page,
        }) => {
          await page.setViewportSize(viewport);
          await openPage(page, path);
          await codeIsReady(page);
          await searchButton(page).click();
          await expect(searchDialog(page).locator('.pagefind-ui__search-input')).toBeFocused();
          const axe = new AxeBuilder({ page })
            // Pagefind names its field with a title and a placeholder only.
            .disableRules(['label-title-only']);
          expect((await axe.analyze()).violations).toEqual([]);
        });
      }
    }

    test('axe finds nothing on a phone with the menu open', async ({ page }) => {
      await page.setViewportSize(PHONE);
      await openPage(page, DOCS);
      await codeIsReady(page);
      await page.getByRole('button', { name: 'Menu' }).click();
      await expect(page.locator('#starlight__sidebar')).toBeVisible();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });
  });
}

// The search button shows the keys of the reader's computer, which its name has to have as well.
for (const [platform, name] of [
  ['MacIntel', 'Search ⌘ K'],
  ['Win32', 'Search Ctrl K'],
] as const) {
  test(`axe finds nothing where the platform is ${platform}`, async ({ page }) => {
    await page.addInitScript((value) => {
      Object.defineProperty(navigator, 'platform', { get: () => value });
    }, platform);
    await openPage(page, DOCS);
    await codeIsReady(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await expect(searchButton(page)).toHaveAccessibleName(name);
  });
}
