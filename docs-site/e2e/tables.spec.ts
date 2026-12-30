import { expect, type Locator, type Page, test } from '@playwright/test';
import { boxOf, DOCS, expectNoSidewaysScroll, PHONE } from './helpers';

const tables = (page: Page) => page.locator('.sl-markdown-content table');
const isWide = (table: Locator) => table.evaluate((each) => each.scrollWidth > each.clientWidth);

/** The colors down a table's edge, one pixel in, the most frequent first. */
async function edgeOf(page: Page, table: Locator, side: 'left' | 'right') {
  await table.scrollIntoViewIfNeeded();
  const box = await boxOf(table);
  const { height: inView = 0 } = page.viewportSize() ?? {};
  // Clear of the header, and of "Back to top".
  const top = Math.max(box.y, 120);
  const png = await page.screenshot({
    clip: {
      x: side === 'left' ? box.x + 1 : box.right - 2,
      y: top,
      width: 1,
      height: Math.min(box.bottom, inView - 80) - top,
    },
  });
  return page.evaluate(
    async (data) => {
      const image = await createImageBitmap(await (await fetch(data)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext('2d');
      if (!context) return '';
      context.drawImage(image, 0, 0);
      const { data: bytes } = context.getImageData(0, 0, image.width, image.height);
      const counts = new Map<string, number>();
      for (let i = 0; i < bytes.length; i += 4) {
        const color = `rgb(${bytes.slice(i, i + 3).join(', ')})`;
        counts.set(color, (counts.get(color) ?? 0) + 1);
      }
      return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
    },
    `data:image/png;base64,${png.toString('base64')}`,
  );
}

test('tables with three columns fit a phone', async ({ page }) => {
  await page.setViewportSize(PHONE);
  for (const path of [DOCS, '/docs/vitepress/components/', '/docs/astro/styling/']) {
    await page.goto(path);
    for (const table of await tables(page).all()) {
      expect(await isWide(table), `${path}: ${await table.innerText()}`).toBe(false);
    }
  }
});

test('the tables about the command show whole where there is room for four columns', async ({
  page,
}) => {
  // On both sides of where the text, the column and the list of headings change. Just after the sidebar
  // comes in, and again after the list of headings does, the first table scrolls.
  for (const width of [768, 799, 920, 1024, 1151, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/docs/astro/init/');
    await expect(tables(page)).toHaveCount(2);
    for (const table of await tables(page).all()) {
      expect(await isWide(table), `${width}px: ${await table.innerText()}`).toBe(false);
    }
    await expectNoSidewaysScroll(page);
  }
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a table that goes on has a shade on that side, ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize(PHONE);
    await page.goto('/docs/astro/init/');
    const ground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const table = tables(page).first();
    expect(await isWide(table)).toBe(true);
    expect(await edgeOf(page, table, 'left')).toBe(ground);
    expect(await edgeOf(page, table, 'right')).not.toBe(ground);
    await table.evaluate((each) => each.scrollTo({ left: each.scrollWidth, behavior: 'instant' }));
    expect(await edgeOf(page, table, 'left')).not.toBe(ground);
    expect(await edgeOf(page, table, 'right')).toBe(ground);
    await expectNoSidewaysScroll(page);
  });
}

// No page has a table in one of these yet.
for (const [what, path, selector] of [
  ['a note', DOCS, '.starlight-aside'],
  ['a band of color', '/agents/', '.band'],
] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`the shade of a table in ${what} fits its ground, ${colorScheme} theme`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize(PHONE);
      await page.goto(path);
      if (what === 'a note') {
        await page.locator('.sl-markdown-content').evaluate((content) => {
          content.innerHTML = '<aside class="starlight-aside"></aside>';
        });
      }
      const places = page.locator(`.sl-markdown-content ${selector}`);
      expect(await places.count()).toBeGreaterThan(0);
      for (const place of await places.all()) {
        await place.evaluate((element) => {
          const cells = '<td>A cell that is wide</td>'.repeat(9);
          element.innerHTML = `<table style="display: block; overflow: auto">${`<tr>${cells}</tr>`.repeat(4)}</table>`;
        });
        const ground = await place.evaluate((each) => getComputedStyle(each).backgroundColor);
        const table = place.locator('table');
        expect(await isWide(table)).toBe(true);
        expect(await edgeOf(page, table, 'left')).toBe(ground);
        expect(await edgeOf(page, table, 'right')).not.toBe(ground);
      }
    });
  }
}

test('a table that is wider than the page scrolls by itself, from the keyboard too', async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await page.goto('/docs/astro/init/');
  // Once the script has run.
  await expect(tables(page).first()).toHaveAttribute('tabindex', '0');
  const wide = await tables(page).evaluateAll((all) =>
    all.map((table) => [table.scrollWidth > table.clientWidth, (table as HTMLElement).tabIndex]),
  );
  expect(wide.some(([isWide]) => isWide)).toBe(true);
  for (const [isWide, tabIndex] of wide) expect(tabIndex).toBe(isWide ? 0 : -1);
});
