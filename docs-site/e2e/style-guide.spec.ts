import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { DESKTOP, expectNoSidewaysScroll, PHONE } from './helpers';

// This site's own style guide, which the kit draws. The kit's own tests are in the root's e2e/. These
// hold the page to what's in it.

const PATH = '/style-guide/';
const STORIES = {
  Foundations: ['Palette', 'Brand colors', 'Theme colors', 'Type', 'Corners', 'Icons'],
  Components: [
    'Logo',
    'Links',
    'Buttons',
    'Copy command',
    'Kit switch',
    'Page actions',
    'Code block',
    'Theme switch',
  ],
  Patterns: ['Bands', 'Header', 'Docs text', 'Footer'],
  Guidelines: ['Writing'],
  Status: ['Known gaps'],
};
/** The ones with no sample for each theme: the kit's own tables of colors, and what's drawn once. */
const PLAIN = [
  'Palette',
  'Brand colors',
  'Theme colors',
  'Header',
  'Footer',
  'Writing',
  'Known gaps',
];

const story = (page: Page, title: string) => page.locator(`[data-sg-story="${title}"]`);

async function openGuide(page: Page) {
  await page.goto(PATH);
  // The kit's scripts show it.
  await expect(page.locator('[data-sg-samples]')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test('has a story for each part of the site, in order', async ({ page }) => {
  await openGuide(page);
  await expect(page).toHaveTitle('Style guide | lookbooklet');
  await expect(page.locator('h1')).toHaveText('Style guide');
  const found = await page
    .locator('[data-sg-group]:not(a)')
    .evaluateAll((groups) =>
      Object.fromEntries(
        groups.map((group) => [
          group.getAttribute('data-sg-group'),
          [...group.querySelectorAll('[data-sg-story]')].map((each) =>
            each.getAttribute('data-sg-story'),
          ),
        ]),
      ),
    );
  expect(found).toEqual(STORIES);
});

test('draws each part in light and in dark, with that theme’s own colors', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await openGuide(page);
    for (const title of Object.values(STORIES).flat()) {
      const panels = story(page, title).locator('.sg-panel > .sg-sample');
      await expect(panels, title).toHaveCount(PLAIN.includes(title) ? 0 : 2);
    }
    for (const [theme, ground, accent] of [
      ['light', 'rgb(255, 255, 255)', 'rgb(106, 47, 208)'],
      ['dark', 'rgb(21, 17, 28)', 'rgb(255, 208, 46)'],
    ] as const) {
      const panel = story(page, 'Kit switch').locator(`[data-sg-panel="${theme}"]`);
      await expect(panel).toBeVisible();
      await expect(panel).toHaveCSS('background-color', ground);
      await expect(panel.locator('[aria-current]')).toHaveCSS('background-color', accent);
    }
    // Its icon goes by the panel, not by the page around it.
    const toggle = (theme: string) =>
      story(page, 'Theme switch').locator(`[data-sg-panel="${theme}"] theme-toggle`);
    await expect(toggle('light').locator('.sun')).toBeVisible();
    await expect(toggle('light').locator('.moon')).toBeHidden();
    await expect(toggle('dark').locator('.moon')).toBeVisible();
    await expect(toggle('dark').locator('.sun')).toBeHidden();
  }
});

test('shows one theme when a reader picks it', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await openGuide(page);
  const panel = (theme: string) => story(page, 'Buttons').locator(`[data-sg-panel="${theme}"]`);
  const examples = page.getByRole('group', { name: 'Examples' });
  await examples.getByRole('button', { name: 'Dark' }).click();
  await expect(panel('light')).toBeHidden();
  await expect(panel('dark')).toBeVisible();
  await examples.getByRole('button', { name: 'Light' }).click();
  await expect(panel('light')).toBeVisible();
  await expect(panel('dark')).toBeHidden();
});

test('its search opens, finds a color by its value, and goes there', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await openGuide(page);
  await page.keyboard.press('ControlOrMeta+k');
  const dialog = page.getByRole('dialog', { name: 'Search' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('combobox').fill('copy command');
  await expect(dialog.getByRole('option').first()).toContainText('Copy command');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/#copy-command$/);
  await expect(story(page, 'Copy command').getByRole('heading')).toBeInViewport();
});

test('every color has a ratio, and none fails', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await openGuide(page);
    const ratios = page.locator('.sg-main .sg-ratio');
    expect(await ratios.count()).toBeGreaterThan(20);
    await expect(ratios.filter({ hasNotText: /\d/ })).toHaveCount(0);
    await expect(page.locator('.sg-main .sg-ratio[data-pass="false"]')).toHaveCount(0);
  }
});

test('the page has a theme switch, and a way home', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await openGuide(page);
  const sidebar = page.locator('#sg-sidebar');
  await sidebar.getByRole('switch', { name: 'Dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(sidebar.getByRole('link', { name: 'Home' }).last()).toHaveAttribute('href', '/');
});

test('is found and shared under its own name', async ({ page }) => {
  await page.goto(PATH);
  const content = (selector: string, name = 'content') =>
    page.locator(`head > ${selector}`).getAttribute(name);
  expect(await content('meta[name="description"]')).toMatch(/lookbooklet/);
  expect(await content('link[rel="canonical"]', 'href')).toMatch(/^https:.*\/style-guide\/$/);
  expect(await content('meta[property="og:image"]')).toMatch(/\/og-card\.png$/);
  await expect(page.locator('head > link[rel="icon"]')).not.toHaveCount(0);
});

for (const colorScheme of ['light', 'dark'] as const) {
  for (const viewport of [
    DESKTOP,
    { width: 768, height: 1024 },
    PHONE,
    { width: 320, height: 700 },
  ]) {
    test(`fits, and axe finds nothing, at ${viewport.width}px, ${colorScheme} theme`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', ({ message }) => errors.push(message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme });
      await openGuide(page);
      await expectNoSidewaysScroll(page);
      // Only what's made to scroll does: no sample is wider than its panel.
      const wide = await page
        .locator('.sg-main, .sg-sample')
        .evaluateAll((boxes) =>
          boxes
            .filter((box) => box.clientWidth > 0 && box.scrollWidth > box.clientWidth + 1)
            .map((box) => box.closest('[data-sg-story]')?.getAttribute('data-sg-story') ?? 'main'),
        );
      expect(wide).toEqual([]);
      // Each part is drawn twice, so a note, which is a landmark, has the same name twice.
      const { violations } = await new AxeBuilder({ page })
        .disableRules('landmark-unique')
        .analyze();
      expect(violations).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}
