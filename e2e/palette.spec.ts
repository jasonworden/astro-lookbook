import { expect, type Locator, type Page, test } from '@playwright/test';

// A Palette and a ColorTable, on the examples' style guide (/style-guide/) and on the page of props that nothing else
// uses (/props/).

const WIDE = { width: 1280, height: 800 };
const TABLET = { width: 768, height: 1024 };
const PHONE = { width: 375, height: 800 };

test.use({ viewport: WIDE });

async function open(page: Page, path = '/style-guide/'): Promise<void> {
  await page.goto(path);
  await expect(page.locator('[data-contrast]:not([data-pass])')).toHaveCount(0);
  await expect(page.locator('.sg-app')).toHaveAttribute('data-sg-smooth', '');
}

const table = (page: Page) => page.getByRole('table', { name: 'Color tokens' });
/** A color's row, by its whole name: a row's own name has all that's in it. */
const rowIn = (table: Locator, name: string) =>
  table.getByRole('row').filter({
    has: table.page().locator('.sg-palette-name', { hasText: new RegExp(`^${name}$`) }),
  });
const row = (page: Page, name: string) => rowIn(table(page), name);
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
  await expect(table(page).getByRole('columnheader')).toHaveText(['Color', 'light', 'dark']);
  await expect(table(page).locator('.sg-palette-title')).toHaveText(['Brand', 'Text', 'Surfaces']);
  await expect(table(page).locator('.sg-palette-name')).toHaveText([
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
  expect(light.x).toBeGreaterThanOrEqual(name.x + name.width);
  // The two themes are joined, with no gap between them.
  expect(dark.x).toBeCloseTo(light.x + light.width, 0);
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
  // The value, then a fill's two samples as one group, side by side.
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
  expect(second.width).toBeCloseTo(first.width, 0);
  expect(value.y + value.height).toBeLessThanOrEqual(first.y);
  // Under each sample, what was measured on it.
  const checks = cell(page, 'Blood', 'light').locator('.sg-swatch-check');
  await expect(checks.locator('.sg-ratio-what')).toHaveText(['As a fill', 'As text']);
  await expect(checks.locator('.sg-ratio')).toHaveText([/^\d+\.\d$/, /^\d+\.\d$/]);
  const [onIt, own] = [await boxOf(checks.first()), await boxOf(checks.last())];
  expect(onIt.y).toBeGreaterThanOrEqual(first.y + first.height);
  expect(onIt.x + onIt.width).toBeLessThanOrEqual(second.x + 1);
  expect(own.x).toBeGreaterThanOrEqual(second.x - 1);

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
  expect(chip.width).toBeCloseTo(letters.width, 0);
  expect(letters.x - (chip.x + chip.width)).toBe(1);
  expect(letters.y).toBe(chip.y);
  await expect(ink.locator('.sg-swatch-group')).toHaveCSS('border-top-left-radius', '10px');
  // Nothing is measured on the bare block, so its number is under the letters.
  await expect(ink.locator('.sg-swatch-check')).toHaveCount(2);
  await expect(ink.locator('.sg-swatch-check').first()).toBeEmpty();
  await expect(ink.locator('.sg-swatch-check').last().locator('.sg-ratio-what')).toHaveText(
    'As text',
  );
  const inkRatio = await boxOf(ink.locator('.sg-ratio'));
  expect(inkRatio.x).toBeGreaterThanOrEqual(letters.x);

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

  // Each number comes after what it's the contrast of, for everyone.
  const whats = cell(page, 'Blood', 'light').locator('.sg-ratio-what');
  await expect(whats).toHaveText(['As a fill', 'As text']);
  await expect(whats.first()).toBeVisible();
});

test('a value is text, not a button', async ({ page }) => {
  await open(page);
  const hex = cell(page, 'Blood', 'light').locator('.sg-swatch-hex');
  expect(await hex.evaluate((el) => el.localName)).toBe('span');
  await expect(hex).not.toHaveAttribute('title');
  await expect(table(page).locator('.sg-hex')).toHaveCount(0);
});

test('shows one theme at a time when only one is picked, or fits', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(cell(page, 'Blood', 'light')).toBeHidden();
  await expect(cell(page, 'Blood', 'dark')).toBeVisible();
  await expect(table(page).getByRole('columnheader')).toHaveText(['Color', 'dark']);

  await page.setViewportSize(PHONE);
  await expect(
    table(page).locator('.sg-palette-cell:visible[data-sg-panel="dark"]'),
  ).not.toHaveCount(0);
  await expect(table(page).locator('.sg-palette-cell:visible[data-sg-panel="light"]')).toHaveCount(
    0,
  );
  // Nothing runs past its cell, or the page.
  const wide = await table(page)
    .locator('.sg-swatch-box:visible')
    .evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).length);
  expect(wide).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // The name is over its value, which is a box of its own with its samples still side by side.
  const [head, value] = [
    await boxOf(row(page, 'Blood').getByRole('rowheader')),
    await boxOf(cell(page, 'Blood', 'dark')),
  ];
  expect(value.y).toBeGreaterThanOrEqual(head.y + head.height);
  expect(value.x).toBeCloseTo(head.x, 0);
  await expect(cell(page, 'Blood', 'dark')).toHaveCSS('border-top-left-radius', '12px');
  const samples = cell(page, 'Blood', 'dark').locator('.sg-swatch');
  expect((await boxOf(samples.last())).y).toBe((await boxOf(samples.first())).y);
  // One theme needs no name on each box, and the row of theme names is still read out.
  await expect(cell(page, 'Blood', 'dark').locator('.sg-palette-theme')).toBeHidden();
  await expect(table(page).getByRole('columnheader')).toHaveText(['Color', 'dark']);
});

test('fits a tablet and a phone with both themes, and never runs past the page', async ({
  page,
}) => {
  for (const [size, beside] of [
    [TABLET, true],
    [PHONE, false],
  ] as const) {
    await page.setViewportSize(size);
    await open(page);
    // Whatever the window fits, show both, as a narrow column in a wide window would.
    await page.locator('.sg-app').evaluate((el) => el.removeAttribute('data-sg-show'));
    const [head, light, dark] = [
      await boxOf(row(page, 'Blood').getByRole('rowheader')),
      await boxOf(cell(page, 'Blood', 'light')),
      await boxOf(cell(page, 'Blood', 'dark')),
    ];
    const label = cell(page, 'Blood', 'light').locator('.sg-palette-theme');
    if (beside) {
      expect(light.x).toBeGreaterThanOrEqual(head.x + head.width);
      expect(dark.y).toBe(light.y);
      await expect(label).toBeHidden();
    } else {
      // The name, then light over dark as one box, each half with its theme's name.
      expect(light.y).toBeGreaterThanOrEqual(head.y + head.height);
      expect(dark.y).toBeCloseTo(light.y + light.height, 0);
      await expect(label).toBeVisible();
      await expect(label).toHaveText('light');
    }
    const overflowing = await page
      .locator('.sg-palette-box :is(.sg-swatch-box, .sg-palette-strip, .sg-palette-head)')
      .evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).length);
    expect(overflowing, `${size.width}px`).toBe(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `${size.width}px`,
    ).toBe(true);
  }
});

test('a palette has a section of its own, with every color once on each theme', async ({
  page,
}) => {
  await open(page);
  const story = page.getByRole('region', { name: 'Palette' });
  await expect(page.locator('.sg-nav').getByRole('link', { name: 'Palette' })).toBeVisible();
  await expect(story.getByRole('table')).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Color tokens' }).locator('.sg-palette-strips'),
  ).toHaveCount(0);
  for (const [theme, ground, blood] of [
    ['light', 'rgb(255, 246, 217)', /rgb\(163, 18, 42\)/],
    ['dark', 'rgb(19, 14, 25)', /rgb\(255, 115, 137\)/],
  ] as const) {
    const strip = story.locator(`.sg-palette-strip[data-sg-panel="${theme}"]`);
    await expect(strip).toHaveCSS('background-color', ground);
    await expect(strip.locator('.sg-palette-strip-label')).toHaveText(theme);
    await expect(strip.locator('.sg-palette-group-title')).toHaveText([
      'Brand',
      'Text',
      'Surfaces',
    ]);
    await expect(strip.getByRole('list')).toHaveCount(3);
    await expect(strip.locator('.sg-palette-block-name')).toHaveText([
      'Blood',
      'Moon',
      'Ink',
      'Dust',
      'Paper',
      'Card',
      'Line',
    ]);
    await expect(strip.getByRole('listitem')).toHaveCount(7);
    await expect(strip.locator('.sg-palette-block > i').first()).toHaveCSS(
      'background-image',
      blood,
    );
  }
  // Each chip laps the one before, and has its value on it.
  const light = story.locator('.sg-palette-strip[data-sg-panel="light"]');
  const chips = light.locator('.sg-palette-block');
  const [blood, moon, ink] = [
    await boxOf(chips.nth(0)),
    await boxOf(chips.nth(1)),
    await boxOf(chips.nth(2)),
  ];
  expect(moon.x).toBeLessThan(blood.x + blood.width - 8);
  expect(moon.y).toBe(blood.y);
  expect(ink.x).toBeCloseTo(blood.x, 0);
  expect(ink.y).toBeGreaterThan(blood.y + blood.height);
  await expect(chips.first().locator('.sg-palette-block-hex')).toHaveText('#a3122a');
  // The two themes are side by side, and only the picked one is shown, with two groups on a line.
  const darkStrip = story.locator('.sg-palette-strip[data-sg-panel="dark"]');
  expect((await boxOf(darkStrip)).y).toBe((await boxOf(light)).y);
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(light).toBeHidden();
  const groups = darkStrip.locator('.sg-palette-group');
  expect((await boxOf(groups.nth(1))).y).toBe((await boxOf(groups.nth(0))).y);
});

const LOOKS = ['Cover', 'Ladders', 'Tray'] as const;
/** A palette's light half, on the page of props. */
const looked = (page: Page, look: (typeof LOOKS)[number]) =>
  page.getByRole('region', { name: look }).locator('.sg-palette-strip[data-sg-panel="light"]');
/** How many colors are on each row of a group. */
const rowsOf = async (group: Locator): Promise<number[]> => {
  const tops = await group
    .locator('.sg-palette-block')
    .evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().top)));
  return [...new Set(tops)].map((top) => tops.filter((other) => other === top).length);
};

for (const size of [WIDE, TABLET, PHONE]) {
  test(`every look fits its panel, at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page, '/props/');
    for (const look of LOOKS) {
      const strip = looked(page, look);
      await expect(strip.getByRole('listitem')).toHaveCount(10);
      const spills = await strip.locator('.sg-palette-block').evaluateAll((all) =>
        all
          .filter((el) => {
            const color = el.querySelector('i')!.getBoundingClientRect();
            const hex = el.querySelector('.sg-palette-block-hex')?.getBoundingClientRect();
            return (
              el.scrollWidth > el.clientWidth + 1 ||
              (hex && (hex.left < color.left || hex.right > color.right || hex.top < color.top))
            );
          })
          .map((el) => el.textContent),
      );
      expect(spills, look).toEqual([]);
      // Seven colors never leave one alone on the last row.
      if (look !== 'Ladders') {
        const rows = await rowsOf(strip.locator('.sg-palette-group').first());
        expect(rows.length === 1 || rows.at(-1)! > 1, `${look}: ${rows}`).toBe(true);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('a cover numbers its groups, with or without a title', async ({ page }) => {
  await open(page, '/props/');
  const groups = looked(page, 'Cover').locator('.sg-palette-group');
  await expect(groups).toHaveCount(3);
  await expect(groups.locator('.sg-palette-group-title')).toHaveCount(2);
  for (const group of await groups.all())
    expect(await group.evaluate((el) => getComputedStyle(el, '::before').content)).toContain(
      'counter(sg-palette, decimal-leading-zero)',
    );
  // The first group's blocks are the biggest.
  const heights = groups.locator('.sg-palette-block:first-child > i');
  expect((await boxOf(heights.nth(0))).height).toBeGreaterThan(
    (await boxOf(heights.nth(1))).height + 20,
  );
});

test("ladders' names are on their colors, and can be read there", async ({ page }) => {
  await open(page, '/props/');
  for (const theme of ['light', 'dark'] as const) {
    const bands = page
      .getByRole('region', { name: 'Ladders' })
      .locator(`.sg-palette-strip[data-sg-panel="${theme}"] .sg-palette-block`);
    const ratios = await bands.evaluateAll((all) => {
      const canvas = document.createElement('canvas').getContext('2d', {
        willReadFrequently: true,
      })!;
      const luminance = (...colors: string[]) => {
        for (const color of colors) {
          canvas.fillStyle = color;
          canvas.fillRect(0, 0, 1, 1);
        }
        const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => {
          const c = n / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      return all.map((el) => {
        const name = el.querySelector('.sg-palette-block-name')!;
        const probe = el.appendChild(document.createElement('b'));
        probe.style.color = 'var(--sg-swatch)';
        const own = getComputedStyle(probe).color;
        probe.remove();
        const pageColor = getComputedStyle(el.closest('.sg-panel')!).backgroundColor;
        const [a, b] = [
          luminance(pageColor, own),
          luminance(pageColor, own, getComputedStyle(name).color),
        ];
        return { name: name.textContent, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
      });
    });
    expect(ratios).toHaveLength(10);
    expect(ratios.filter(({ ratio }) => ratio < 4.5)).toEqual([]);
  }
  const box = await boxOf(looked(page, 'Ladders').locator('.sg-palette-block').first());
  const name = await boxOf(looked(page, 'Ladders').locator('.sg-palette-block-name').first());
  expect(name.y).toBeGreaterThan(box.y);
  expect(name.y + name.height).toBeLessThan(box.y + box.height);
});

test("a tray is light or dark with its theme, and takes a site's own color", async ({ page }) => {
  await open(page, '/props/');
  const tray = (theme: string) =>
    page
      .getByRole('region', { name: 'Tray' })
      .locator(`.sg-palette-strip[data-sg-panel="${theme}"] .sg-palette-runs`);
  await expect(tray('light')).toHaveCSS('background-color', 'rgb(226, 228, 232)');
  await expect(tray('dark')).toHaveCSS('background-color', 'rgb(21, 21, 24)');
  // With no values, as asked.
  await expect(tray('light').locator('.sg-palette-block-hex')).toHaveCount(0);
  await page.addStyleTag({ content: '.sg-theme { --sg-tray: rgb(53, 43, 37) }' });
  await expect(tray('light')).toHaveCSS('background-color', 'rgb(53, 43, 37)');
});

test("has a group's colors together on the line of its title, in each theme", async ({ page }) => {
  await open(page);
  const brand = table(page)
    .getByRole('row')
    .filter({ has: page.locator('.sg-palette-title', { hasText: 'Brand' }) });
  const title = await boxOf(brand.locator('.sg-palette-title'));
  for (const theme of ['light', 'dark'] as const) {
    const set = brand.locator(`[data-sg-panel="${theme}"] .sg-palette-set`);
    await expect(set).toHaveAttribute('aria-hidden', 'true');
    await expect(set.locator('i')).toHaveCount(2);
    const [first, second, box] = [
      await boxOf(set.locator('i').first()),
      await boxOf(set.locator('i').last()),
      await boxOf(set),
    ];
    expect(second.x).toBeCloseTo(first.x + first.width, 0);
    expect(first.width).toBeGreaterThan(20);
    // On the title's line, and on the column's own ground: no box of its own.
    expect(box.y).toBeLessThan(title.y + title.height);
    expect(box.y + box.height).toBeGreaterThan(title.y);
    await expect(set).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
  await expect(brand.locator('[data-sg-panel="light"]')).toHaveCSS('border-top-width', '0px');

  // On a phone they'd be in a box of their own, so there's only the title over the first color.
  await page.setViewportSize(PHONE);
  await expect(brand.locator('.sg-palette-title')).toBeVisible();
  for (const set of await brand.locator('.sg-palette-set').all()) await expect(set).toBeHidden();
});

test('the columns read as one panel each, with no gaps between rows', async ({ page }) => {
  await open(page);
  const cells = table(page).locator('.sg-palette-cell[data-sg-panel="light"]');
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
  const onAccent = page.getByRole('table', { name: 'On the accent' });
  const muted = rowIn(onAccent, 'Muted').locator('[data-sg-panel="light"]');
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

  // Its own ground wins over the table's.
  await expect(muted.locator('.sg-ratio')).toHaveAttribute('data-bg', '--sg-page');
  await expect(muted.locator('.sg-swatch-aa')).toHaveAttribute('data-big', '');
  const mark = rowIn(onAccent, 'Mark').locator('[data-sg-panel="light"]');
  await expect(mark.locator('.sg-swatch[data-as="text"]')).toHaveCSS('background-color', accent);
  await expect(mark.locator('.sg-ratio')).toHaveAttribute('data-bg', '--sg-accent');
  await expect(mark.locator('.sg-ratio')).toHaveAttribute('data-min', '2');
  await expect(mark.locator('.sg-swatch-glyph')).toBeVisible();
  // It fails, so it's a solid mark.
  await expect(mark.locator('.sg-ratio')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  // No title for the group, and nothing to measure on a text color with no level.
  await expect(onAccent.locator('.sg-palette-title')).toHaveCount(0);
  const bare = rowIn(onAccent, 'Unmeasured').locator('[data-sg-panel="light"]');
  await expect(bare.locator('.sg-swatch')).toHaveCount(2);
  await expect(bare.locator('.sg-ratio')).toHaveCount(0);
});

test('colors that are the same in both themes have one column, whichever theme is shown', async ({
  page,
}) => {
  await open(page, '/props/');
  const one = page.getByRole('table', { name: 'The same in both' });
  const mark = rowIn(one, 'Mark').first();
  await expect(one.getByRole('columnheader')).toHaveText(['Color', 'light and dark']);
  await expect(mark.getByRole('cell')).toHaveCount(1);
  await expect(mark.locator('.sg-ratio, .sg-swatch-hex').first()).toHaveText(/^#/);

  for (const viewport of [WIDE, PHONE]) {
    await page.setViewportSize(viewport);
    for (const shown of ['light', 'dark', 'both']) {
      await page.locator('.sg-app').evaluate((app, theme) => {
        if (theme === 'both') app.removeAttribute('data-sg-show');
        else app.setAttribute('data-sg-show', theme);
      }, shown);
      await expect(mark.getByRole('cell'), shown).toBeVisible();
      const [table, name, value] = [
        await boxOf(one),
        await boxOf(mark.getByRole('rowheader')),
        await boxOf(mark.getByRole('cell')),
      ];
      // To the end of the table, with no empty column after it.
      expect(value.x + value.width, shown).toBeCloseTo(table.x + table.width, 0);
      if (viewport === WIDE) expect(value.x, shown).toBeGreaterThanOrEqual(name.x + name.width - 1);
      else expect(value.y, shown).toBeGreaterThanOrEqual(name.y + name.height - 1);
    }
  }
});

test("one column is drawn in its own theme, whatever the page's", async ({ page }) => {
  const seen: string[][] = [];
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await open(page, '/props/');
    const both = page.getByRole('table', { name: 'On the accent' });
    const one = page.getByRole('table', { name: 'The same in both' });
    const value = one.locator('[role="cell"]').filter({ has: page.locator('.sg-swatch-hex') });
    await expect(value.first()).toHaveCSS('color-scheme', 'dark');
    const ground = (cell: Locator) => cell.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await ground(value.first())).toBe(
      await ground(both.locator('[role="cell"][data-sg-panel="dark"]').first()),
    );
    seen.push([
      await ground(value.first()),
      ...(await one.locator('.sg-swatch-hex').allTextContents()),
    ]);
  }
  expect(seen[0]).toEqual(seen[1]);
  expect(seen[0]!.length).toBeGreaterThan(5);
});

test('chips with a single group take the whole width', async ({ page }) => {
  await open(page);
  await page.locator('.sg-app').evaluate((app) => app.setAttribute('data-sg-show', 'light'));
  const runs = page.locator('[data-look="chips"] [data-sg-panel="light"] .sg-palette-runs');
  await runs.evaluate((el) => {
    while (el.children.length > 1) el.lastElementChild!.remove();
  });
  const [all, group] = [await boxOf(runs), await boxOf(runs.locator('.sg-palette-group'))];
  expect(all.width).toBeGreaterThan(640);
  expect(group.width).toBeCloseTo(all.width, 0);
});

test('a ratio that fails is a solid mark with a cross', async ({ page }) => {
  await open(page, '/props/');
  const onAccent = page.getByRole('table', { name: 'On the accent' });
  const failing = onAccent.locator('.sg-ratio[data-pass="false"]').first();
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
  await expect(page.locator('.sg-palette-block-hex').first()).toBeHidden();
  await context.close();
});
