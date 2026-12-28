import { expect, type Locator, type Page, test } from '@playwright/test';

// A Palette, on the examples' style guide (/style-guide/) and on the page of props that nothing else
// uses (/props/).

const WIDE = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 800 };

test.use({ viewport: WIDE });

async function open(page: Page, path = '/style-guide/'): Promise<void> {
  await page.goto(path);
  await expect(page.locator('[data-contrast]:not([data-pass])')).toHaveCount(0);
  await expect(page.locator('.sg-app')).toHaveAttribute('data-sg-smooth', '');
}

const palette = (page: Page) => page.getByRole('table', { name: 'Colors' });
/** A color's row, by its whole name: a row's own name has all that's in it. */
const rowIn = (table: Locator, name: string) =>
  table.getByRole('row').filter({
    has: table.page().locator('.sg-palette-name', { hasText: new RegExp(`^${name}$`) }),
  });
const row = (page: Page, name: string) => rowIn(palette(page), name);
/** A color's cell in one theme. The first column is its name. */
const cell = (page: Page, name: string, theme: 'light' | 'dark') =>
  row(page, name).locator(`.sg-palette-cell[data-sg-panel="${theme}"]`);
const boxOf = async (locator: Locator) => (await locator.boundingBox())!;

test('says what it measures, then lists each color once with both themes beside it', async ({
  page,
}) => {
  await open(page);
  await expect(page.locator('.sg-palette-intro')).toHaveText(
    'Every color is measured against the WCAG contrast that its job needs, in light and in dark. ' +
      'Hover over a number, or select it, for what it was measured against.',
  );
  await expect(palette(page).getByRole('columnheader')).toHaveText(['Color', 'light', 'dark']);
  await expect(palette(page).locator('.sg-palette-title')).toHaveText([
    'Brand',
    'Text',
    'Surfaces',
  ]);
  await expect(palette(page).locator('.sg-palette-name')).toHaveText([
    'Blood',
    'Moon',
    'Ink',
    'Dust',
    'Paper',
    'Card',
    'Line',
  ]);
  await expect(row(page, 'Blood').locator('.sg-palette-token')).toHaveText('--blood');
  await expect(row(page, 'Blood').locator('.sg-palette-use')).toHaveText('Buttons and links.');

  const [name, light, dark] = [
    await boxOf(row(page, 'Blood').getByRole('rowheader')),
    await boxOf(cell(page, 'Blood', 'light')),
    await boxOf(cell(page, 'Blood', 'dark')),
  ];
  expect(light.x).toBeGreaterThan(name.x + name.width);
  expect(dark.x).toBeGreaterThan(light.x + light.width);
  expect(dark.y).toBe(light.y);
  expect(dark.width).toBeCloseTo(light.width, 0);
});

test("shows each theme's own value and measures it there", async ({ page }) => {
  await open(page);
  for (const [theme, hex, page_] of [
    ['light', '#A3122A', 'rgb(255, 246, 217)'],
    ['dark', '#FF7389', 'rgb(19, 14, 25)'],
  ] as const) {
    const blood = cell(page, 'Blood', theme);
    await expect(blood).toHaveCSS('background-color', page_);
    await expect(blood.locator('.sg-swatch-hex')).toHaveText(hex, { ignoreCase: true });
    await expect(blood.locator('.sg-swatch-hex')).toHaveCSS('text-transform', 'uppercase');
    // The fill with its text, then the color as text on the page.
    await expect(blood.locator('.sg-swatch')).toHaveCount(2);
    await expect(blood.locator('.sg-ratio')).toHaveText([/^\d+\.\d$/, /^\d+\.\d$/]);
    await expect(blood.locator('.sg-ratio[data-pass="true"]')).toHaveCount(2);
  }
  const fill = cell(page, 'Blood', 'light').locator('.sg-swatch').first();
  await expect(fill).toHaveCSS('background-image', /rgb\(163, 18, 42\)/);
  await expect(fill).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(cell(page, 'Blood', 'light').locator('.sg-swatch').last()).toHaveCSS(
    'color',
    'rgb(163, 18, 42)',
  );
});

test('draws a color as what it is used for', async ({ page }) => {
  await open(page);
  // A fill's two samples are one group, side by side, and the value comes after them.
  const [pair, hex] = [
    cell(page, 'Blood', 'light').locator('.sg-swatch'),
    cell(page, 'Blood', 'light').locator('.sg-swatch-hex'),
  ];
  const [first, second, value] = [
    await boxOf(pair.first()),
    await boxOf(pair.last()),
    await boxOf(hex),
  ];
  expect(second.y).toBe(first.y);
  expect(second.x - (first.x + first.width)).toBe(1);
  expect(value.x).toBeGreaterThan(second.x + second.width);

  // Text only: a bare block of the color, which thin letters show little of, joined to the letters.
  const ink = cell(page, 'Ink', 'light');
  await expect(ink.locator('.sg-swatch')).toHaveCount(2);
  await expect(ink.locator('.sg-swatch-chip')).toHaveCSS('background-image', /rgb\(53, 33, 15\)/);
  await expect(ink.locator('.sg-swatch-aa')).toHaveText('Aa');
  await expect(ink.locator('.sg-swatch[data-as="text"]')).toHaveCSS('color', 'rgb(53, 33, 15)');
  const [chip, letters] = [
    await boxOf(ink.locator('.sg-swatch-chip')),
    await boxOf(ink.locator('.sg-swatch[data-as="text"]')),
  ];
  expect(chip.width).toBe(44);
  expect(letters.x - (chip.x + chip.width)).toBe(1);
  expect(letters.y).toBe(chip.y);
  await expect(ink.locator('.sg-swatch-group')).toHaveCSS('border-top-left-radius', '10px');

  // A bare fill has nothing to measure.
  const paper = cell(page, 'Paper', 'light');
  await expect(paper.locator('.sg-swatch')).toHaveCount(1);
  await expect(paper.locator('.sg-swatch')).toHaveCSS('background-image', /rgb\(255, 246, 217\)/);
  await expect(paper.locator('.sg-ratio')).toHaveCount(0);
  await expect(paper.locator('.sg-swatch-hex')).toHaveText('#FFF6D9', { ignoreCase: true });

  // Decoration is a line, with a ratio that has nothing to pass.
  const line = cell(page, 'Line', 'light');
  await expect(line.locator('.sg-swatch-rule')).toBeVisible();
  await expect(line.locator('.sg-ratio')).toHaveAttribute('data-level', 'Decorative');
  expect(
    await line.locator('.sg-ratio').evaluate((el) => getComputedStyle(el, '::before').content),
  ).toBe('none');
  expect(
    await ink.locator('.sg-ratio').evaluate((el) => getComputedStyle(el, '::before').content),
  ).toContain('✓');
});

test('a number looks like it opens, and opens a tip that says what it means', async ({ page }) => {
  await open(page);
  const ratio = cell(page, 'Ink', 'light').locator('.sg-ratio');
  await expect(ratio).toHaveCSS('text-decoration-line', 'underline');
  await expect(ratio).toHaveCSS('text-decoration-style', 'dotted');
  await expect(ratio).toHaveCSS('cursor', 'pointer');
  await expect(ratio).toHaveAccessibleDescription(/Readable at any size.*Measured \d+\.\d:1/);

  const tip = cell(page, 'Ink', 'light').locator('.sg-tip');
  await expect(tip).toBeHidden();
  await ratio.click();
  await expect(tip).toBeVisible();
  await expect(tip).toContainText('Readable at any size');
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();

  // Read out with what it is, which the sample shows to everyone else.
  await expect(cell(page, 'Blood', 'light').locator('.sg-swatch > .sg-sr')).toHaveText([
    'Text on it',
    'As text',
  ]);
});

test('a value is text, not a button', async ({ page }) => {
  await open(page);
  const hex = cell(page, 'Blood', 'light').locator('.sg-swatch-hex');
  expect(await hex.evaluate((el) => el.localName)).toBe('span');
  await expect(hex).not.toHaveAttribute('title');
  await expect(palette(page).locator('.sg-hex')).toHaveCount(0);
});

test('shows one theme at a time when only one is picked, or fits', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(cell(page, 'Blood', 'light')).toBeHidden();
  await expect(cell(page, 'Blood', 'dark')).toBeVisible();
  await expect(palette(page).getByRole('columnheader')).toHaveText(['Color', 'dark']);

  await page.setViewportSize(PHONE);
  await expect(
    palette(page).locator('.sg-palette-cell:visible[data-sg-panel="dark"]'),
  ).not.toHaveCount(0);
  await expect(
    palette(page).locator('.sg-palette-cell:visible[data-sg-panel="light"]'),
  ).toHaveCount(0);
  // Nothing runs past its cell, or the page.
  const wide = await palette(page)
    .locator('.sg-palette-swatch:visible')
    .evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).length);
  expect(wide).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // Each sample has a line to itself, with the value under them.
  const samples = cell(page, 'Blood', 'dark').locator('.sg-swatch');
  const [first, second, hex] = [
    await boxOf(samples.first()),
    await boxOf(samples.last()),
    await boxOf(cell(page, 'Blood', 'dark').locator('.sg-swatch-hex')),
  ];
  expect(second.y).toBeGreaterThan(first.y + first.height);
  expect(hex.y).toBeGreaterThan(second.y + second.height);
});

test('the columns read as one panel each, with no gaps between rows', async ({ page }) => {
  await open(page);
  const cells = palette(page).locator('.sg-palette-cell[data-sg-panel="light"]');
  const boxes = await cells.evaluateAll((all) =>
    all.map((el) => {
      const { top, bottom } = el.getBoundingClientRect();
      return { top, bottom };
    }),
  );
  expect(boxes.length).toBeGreaterThan(8);
  for (let i = 1; i < boxes.length; i++)
    expect(boxes[i]!.top, `row ${i}`).toBeLessThanOrEqual(boxes[i - 1]!.bottom);
  await expect(cells.first()).toHaveCSS('border-top-left-radius', '12px');
  await expect(cells.last()).toHaveCSS('border-bottom-left-radius', '12px');
  await expect(cells.last()).toHaveCSS('border-bottom-width', '1px');
});

test('a color on a ground of its own is drawn and measured there', async ({ page }) => {
  await open(page, '/props/');
  const table = page.getByRole('table', { name: 'On the accent' });
  const muted = rowIn(table, 'Muted').locator('[data-sg-panel="light"]');
  const accent = await page
    .locator('.sg-palette-cell[data-sg-panel="light"]')
    .first()
    .evaluate((el) => {
      const probe = el.appendChild(document.createElement('i'));
      probe.style.color = 'var(--sg-accent)';
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    });

  // Its own ground wins over the palette's.
  await expect(muted.locator('.sg-ratio')).toHaveAttribute('data-bg', '--sg-page');
  await expect(muted.locator('.sg-swatch-aa')).toHaveAttribute('data-big', '');
  const mark = rowIn(table, 'Mark').locator('[data-sg-panel="light"]');
  await expect(mark.locator('.sg-swatch[data-as="text"]')).toHaveCSS('background-color', accent);
  await expect(mark.locator('.sg-ratio')).toHaveAttribute('data-bg', '--sg-accent');
  await expect(mark.locator('.sg-ratio')).toHaveAttribute('data-min', '2');
  await expect(mark.locator('.sg-swatch-glyph')).toBeVisible();
  // The number brings the page's colors, whatever the ground is.
  await expect(mark.locator('.sg-ratio')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  // No title for the group, and nothing to measure on a text color with no level.
  await expect(table.locator('.sg-palette-title')).toHaveCount(0);
  const bare = rowIn(table, 'Unmeasured').locator('[data-sg-panel="light"]');
  await expect(bare.locator('.sg-swatch')).toHaveCount(2);
  await expect(bare.locator('.sg-ratio')).toHaveCount(0);
});

test('a ratio that fails is a solid mark with a cross', async ({ page }) => {
  await open(page, '/props/');
  const table = page.getByRole('table', { name: 'On the accent' });
  const failing = table.locator('.sg-ratio[data-pass="false"]').first();
  await expect(failing).toBeVisible();
  await expect(failing).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  expect(await failing.evaluate((el) => getComputedStyle(el, '::before').content)).toContain('✕');
});

test('without JavaScript the samples show, and the values do not', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL: baseURL!, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/style-guide/');
  await expect(cell(page, 'Blood', 'light').locator('.sg-swatch').first()).toBeVisible();
  await expect(cell(page, 'Blood', 'light').locator('.sg-swatch-hex')).toBeHidden();
  await context.close();
});
