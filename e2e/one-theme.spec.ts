// The two example sites that have only a dark theme, one in each kit. They're the same site, so the same
// tests run on both.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const GUIDE = '/style-guide/';

async function open(page: Page, path = GUIDE): Promise<void> {
  await page.goto(path);
  await expect(page.locator('[data-contrast]:not([data-pass])')).toHaveCount(0);
}

const widthOf = async (page: Page, selector: string) =>
  (await page.locator(selector).first().boundingBox())!.width;

test('each example is drawn once, with no control for a theme', async ({ page }) => {
  await open(page);
  await expect(page.locator('.sg-panels').first()).toBeVisible();
  for (const panels of await page.locator('.sg-panels').all()) {
    await expect(panels.locator('.sg-panel')).toHaveCount(1);
  }
  await expect(page.locator('[data-sg-panel="light"]')).toHaveCount(0);
  await expect(page.getByText('Examples', { exact: true })).toHaveCount(0);
  await expect(page.locator('.sg-toolbar').getByRole('switch')).toHaveCount(0);
  await expect(page.locator('.sg-app')).not.toContainText(/\blight and dark\b/i);
  // A plain id is enough, because nothing else on the page has it.
  await expect(page.locator('#telescope')).toHaveCount(1);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the page is dark on a machine set to ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page);
    for (const part of ['.sg-app', '.sg-panel', '.sg-sidebar', 'dialog.sg-search']) {
      await expect(page.locator(part).first(), part).toHaveCSS('color-scheme', 'dark');
    }
    for (const part of ['.sg-app', '.sg-panel']) {
      await expect(page.locator(part).first(), part).toHaveCSS(
        'background-color',
        'rgb(16, 19, 31)',
      );
    }
  });
}

for (const width of [1600, 1280, 375]) {
  test(`the one panel has all the room, ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    const room = await widthOf(page, '.sg-title');
    expect(await widthOf(page, '.sg-panels .sg-panel')).toBeCloseTo(room, 0);
    expect(await widthOf(page, '.sg-palette-strip')).toBeCloseTo(room, 0);
    expect(await widthOf(page, '.sg-palette')).toBeCloseTo(room, 0);
  });
}

test('the color table has one column of values, measured', async ({ page }) => {
  await open(page);
  const table = page.getByRole('table', { name: 'Color tokens' });
  await expect(table.getByRole('columnheader')).toHaveText(['Color', 'value']);
  await expect(table.getByRole('row').nth(2).getByRole('cell')).toHaveCount(1);
  await expect(page.locator('.sg-palette-intro')).toHaveText(
    /^Every color is measured against the WCAG contrast that its job needs\. Hover/,
  );
  await expect(table.locator('[data-contrast]').first()).toBeVisible();
  await expect(table.locator('[data-pass="false"]')).toHaveCount(0);
});

test('the width buttons and the search work', async ({ page }) => {
  await open(page);
  const party = page.locator('[data-sg-id="party"]');
  const narrow = (await party.locator('.sg-canvas').boundingBox())!.width;
  await party.getByRole('button', { name: 'Desktop' }).click();
  await expect
    .poll(async () => (await party.locator('.sg-canvas').boundingBox())!.width)
    .toBeGreaterThan(narrow);

  await page.keyboard.press('ControlOrMeta+k');
  await page.getByRole('combobox', { name: 'Search sections' }).fill('telescope');
  await expect(page.getByRole('option')).toHaveCount(1);
  await expect(page.getByRole('option')).toContainText('Text field');
});

test.describe('with no JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the page is dark, with one panel for each example', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 800 });
    await page.goto(GUIDE);
    await expect(page.locator('.sg-app')).toHaveCSS('color-scheme', 'dark');
    expect(await widthOf(page, '.sg-panels .sg-panel')).toBeCloseTo(
      await widthOf(page, '.sg-title'),
      0,
    );
  });
});

for (const path of ['/', GUIDE]) {
  for (const width of [1280, 320]) {
    test(`${path} fits and axe finds nothing, ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page, path);
      const extra = await page.evaluate(() => {
        const { scrollWidth, clientWidth } = document.documentElement;
        return scrollWidth - clientWidth;
      });
      expect(extra).toBe(0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      ).toEqual([]);
    });
  }
}
