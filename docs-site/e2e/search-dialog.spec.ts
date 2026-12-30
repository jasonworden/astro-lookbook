import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  boxOf,
  DESKTOP,
  DOCS,
  HOME,
  openPage,
  PHONE,
  restPointer,
  searchButton as opener,
  searchDialog as dialog,
  searchField as field,
  showsFocus,
  styleOf,
} from './helpers';

// The dialog is Starlight's and what is in it is Pagefind's, so a new version of either can break
// the styles (src/styles/search.css) and the keys (src/scripts/search-keys.ts).

/** A word with more than one page of results. */
const WORD = 'theme';

const SHORTCUT = 'ControlOrMeta+k';
const options = (page: Page) => dialog(page).getByRole('option');
const lit = (page: Page) => dialog(page).locator('[aria-selected="true"]');
const results = (page: Page) => page.locator('.pagefind-ui__result');

/** Until the results are those of this search, each with its link drawn. */
async function drawn(page: Page, term: string) {
  await expect(page.locator('.pagefind-ui__message')).toHaveText(new RegExp(`for ${term}$`));
  await expect(page.locator('.pagefind-ui__result-link').first()).toBeVisible();
  await expect(page.locator('.pagefind-ui__result:not(:has(a))')).toHaveCount(0);
}

/** Opens the dialog and searches. */
async function search(page: Page, term = WORD) {
  await openPage(page, DOCS);
  await opener(page).click();
  await expect(field(page)).toBeFocused();
  await field(page).fill(term);
  await drawn(page, term);
}

/** Holds back what Pagefind fetches from here on, until the call returned. */
async function hold(page: Page, files: string) {
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route(files, async (route) => {
    await promise;
    await route.continue();
  });
  return resolve;
}

// How it opens and closes.

const closings: Record<string, (page: Page) => Promise<void>> = {
  Escape: (page) => page.keyboard.press('Escape'),
  'a click outside': (page) => page.mouse.click(8, 700),
  'the close button': (page) =>
    dialog(page)
      .locator('.search-close, button[data-close-modal]')
      .filter({ visible: true })
      .click(),
  'the shortcut': (page) => page.keyboard.press(SHORTCUT),
};

for (const path of [HOME, DOCS]) {
  for (const [name, close] of Object.entries(closings)) {
    test(`on ${path}, opened with the pointer, ${name} leaves its button as it was`, async ({
      page,
    }) => {
      await page.setViewportSize(DESKTOP);
      await openPage(page, path);
      await restPointer(page);
      const before = await styleOf(opener(page));
      await opener(page).click();
      await expect(dialog(page)).toBeVisible();
      await expect(field(page)).toBeFocused();
      await close(page);
      await expect(dialog(page)).toBeHidden();
      await expect(opener(page)).toBeFocused();
      await expect.poll(() => showsFocus(page)).toBe(false);
      await restPointer(page);
      expect(await styleOf(opener(page))).toEqual(before);
    });

    test(`on ${path}, opened with the shortcut, ${name} leaves nothing lit`, async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await openPage(page, path);
      await restPointer(page);
      const before = await styleOf(opener(page));
      await page.keyboard.press(SHORTCUT);
      await expect(dialog(page)).toBeVisible();
      await close(page);
      await expect(dialog(page)).toBeHidden();
      await expect(page.locator('body')).toBeFocused();
      await restPointer(page);
      expect(await styleOf(opener(page))).toEqual(before);
    });
  }
}

test('opened with the keyboard, Escape leaves focus in view on its button', async ({ page }) => {
  await openPage(page, DOCS);
  await opener(page).focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(opener(page)).toBeFocused();
  expect(await showsFocus(page)).toBe(true);
});

test('the shortcut gives focus back to where it was', async ({ page }) => {
  await openPage(page, DOCS);
  const theme = page.locator('header.header').getByRole('switch');
  // Pressed with the mouse, so it shows no focus, then or later.
  await theme.click();
  await page.keyboard.press(SHORTCUT);
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(theme).toBeFocused();
  await expect.poll(() => showsFocus(page)).toBe(false);
  await expect(theme).toHaveCSS('outline-style', 'none');
  // The next key shows it again.
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(theme).toBeFocused();
  await expect(theme).not.toHaveCSS('outline-style', 'none');
});

test('the shortcut opens it from a phone too, and Cancel closes it', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await openPage(page, DOCS);
  await opener(page).click();
  await expect(field(page)).toBeFocused();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(opener(page)).toBeFocused();
  expect(await showsFocus(page)).toBe(false);
});

test('letters typed before Pagefind is there are kept', async ({ page }) => {
  const release = await hold(page, '**/_astro/ui-core*');
  await openPage(page, DOCS);
  await page.keyboard.press(SHORTCUT);
  await page.keyboard.type('Starl');
  await expect(field(page)).toHaveCount(0);
  await expect(dialog(page).getByRole('textbox')).toHaveValue('Starl');
  release();
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue('Starl');
  await page.keyboard.type('ight');
  await drawn(page, 'Starlight');
  await expect(dialog(page).getByRole('combobox')).toHaveCount(1);
  await expect(dialog(page).getByRole('textbox')).toHaveCount(0);
});

test('back and forward after a result', async ({ page }) => {
  await search(page, 'moving');
  const href = (await options(page).first().getAttribute('href')) ?? '';
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`${href.replace(/[?].*$/, '')}`));
  await page.goBack();
  await expect(page).toHaveURL(DOCS);
  await expect(dialog(page)).toBeHidden();
  await expect(opener(page)).toBeEnabled();
  await page.keyboard.press(SHORTCUT);
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goForward();
  await expect(page).toHaveURL(new RegExp(`${href.replace(/[?].*$/, '')}`));
  await expect(dialog(page)).toBeHidden();
});

// How it looks.

for (const viewport of [DESKTOP, PHONE]) {
  test(`the field stays put, and "Load more" reaches both edges, at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await search(page);
    const more = page.locator('.pagefind-ui__button');
    const before = await boxOf(field(page));
    const count = await results(page).count();
    await more.scrollIntoViewIfNeeded();
    expect(await boxOf(field(page))).toEqual(before);
    const row = await boxOf(more);
    const frame = await boxOf(page.locator('.dialog-frame'));
    expect(row.x).toBeCloseTo(frame.x, 0);
    await more.click();
    await expect.poll(() => results(page).count()).toBeGreaterThan(count);
  });
}

test('it is as tall while it searches as with its results', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await openPage(page, DOCS);
  await opener(page).click();
  await expect(field(page)).toBeFocused();
  const release = await hold(page, '**/pagefind/index/**');
  await field(page).fill(WORD);
  await expect(page.locator('.pagefind-ui__message')).toContainText('Searching');
  const { height } = await boxOf(dialog(page));
  release();
  await drawn(page, WORD);
  expect((await boxOf(dialog(page))).height).toBe(height);
});

test('on a phone, clear and Cancel stand apart', async ({ page }) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 700 });
    await search(page);
    const clear = await boxOf(page.locator('.pagefind-ui__search-clear'));
    const cancel = await boxOf(page.getByRole('button', { name: 'Cancel' }));
    expect(clear.right).toBeLessThanOrEqual(cancel.x);
    expect(cancel.right).toBeLessThanOrEqual(width);
  }
});

test('has pages to start from until something is typed', async ({ page }) => {
  await openPage(page, DOCS);
  await opener(page).click();
  const start = page.getByRole('navigation', { name: 'Start here' });
  await expect(start).toBeVisible();
  await expect(field(page)).toBeFocused();
  // Straight from the field to the list: there is nothing to clear yet.
  await page.keyboard.press('Tab');
  await expect(start.getByRole('link').first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(start.getByRole('link').nth(1)).toBeFocused();
  for (const link of await start.getByRole('link').all()) {
    const href = (await link.getAttribute('href')) ?? '';
    expect((await page.request.get(href)).status(), href).toBe(200);
  }
  await field(page).fill(WORD);
  await drawn(page, WORD);
  await expect(start).toBeHidden();
  await page.locator('.pagefind-ui__search-clear').click();
  await expect(start).toBeVisible();
  await start.getByRole('link', { name: 'The command' }).click();
  await expect(page).toHaveURL('/docs/init/');
});

test('the pages to start from stay below the field in a short window', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 340 });
  await openPage(page, DOCS);
  await opener(page).click();
  await expect(field(page)).toBeFocused();
  const start = await boxOf(page.locator('.search-start'));
  expect(start.y).toBeGreaterThanOrEqual((await boxOf(field(page))).bottom);
});

for (const theme of ['light', 'dark'] as const) {
  for (const viewport of [DESKTOP, PHONE]) {
    test(`axe finds nothing in it at ${viewport.width}px, ${theme} theme`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: theme });
      await search(page);
      const check = async () => {
        const axe = new AxeBuilder({ page })
          .include('site-search dialog')
          // Pagefind names its field with a title and a placeholder only.
          .disableRules(['label-title-only']);
        expect((await axe.analyze()).violations).toEqual([]);
      };
      await check();
      await page.locator('.pagefind-ui__search-clear').click();
      await expect(page.locator('.search-start')).toBeVisible();
      await check();
    });
  }
}

// The keys: focus stays in the field, and one highlight moves through the results.

async function expectLit(page: Page, index: number) {
  const option = options(page).nth(index);
  await expect(option).toHaveAttribute('aria-selected', 'true');
  await expect(lit(page)).toHaveCount(1);
  await expect(field(page)).toHaveAttribute(
    'aria-activedescendant',
    (await option.getAttribute('id')) ?? 'no id',
  );
}

/** The rows of a list of results that have another color than the rest. */
const tinted = (rows: Locator) =>
  rows.evaluateAll((all) => {
    const colors = all.map((row) => getComputedStyle(row).backgroundColor);
    return colors.flatMap((color, index) => (color === colors.at(-1) ? [] : [index]));
  });

test('the arrow keys move one highlight, and focus stays in the field', async ({ page }) => {
  await search(page);
  const count = await options(page).count();
  await expect(options(page).last()).toHaveText('Load more results');
  await expectLit(page, 0);
  await page.keyboard.press('ArrowDown');
  await expectLit(page, 1);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expectLit(page, count - 1);
  await page.keyboard.press('ArrowDown');
  await expectLit(page, 0);
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveAttribute('role', 'combobox');
  await expect(field(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('listbox', { name: 'Results' })).toBeVisible();
});

test('one row at most is tinted, also under the pointer', async ({ page }) => {
  await search(page);
  const rows = page.locator(
    '.pagefind-ui__result-title:not(.pagefind-ui__result-nested *), .pagefind-ui__result-nested:not(:has([href$="#_top"]))',
  );
  expect(await tinted(rows)).toEqual([0]);
  await options(page).nth(2).hover();
  await expectLit(page, 2);
  expect(await tinted(rows)).toEqual([2]);
  await page.keyboard.press('ArrowDown');
  await expectLit(page, 3);
  expect(await tinted(rows)).toEqual([3]);
});

test('the highlight stays in view, whatever a resting mouse is over', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await search(page);
  await options(page).nth(1).hover();
  await expectLit(page, 1);
  const count = await options(page).count();
  for (let i = 2; i < count; i++) {
    await page.keyboard.press('ArrowDown');
    await expectLit(page, i);
    // Not 1, because the edges of the list and of a row can be a part of a pixel apart.
    await expect(options(page).nth(i)).toBeInViewport({ ratio: 0.99 });
  }
});

test('two pages with one title say whose docs they are from', async ({ page }) => {
  await search(page, 'themes');
  for (const kit of ['Astro', 'VitePress']) {
    await expect(options(page).filter({ hasText: `Themes (${kit})` })).toHaveCount(1);
  }
});

test('Enter opens the highlighted result', async ({ page }) => {
  await search(page);
  const href = await options(page).nth(1).getAttribute('href');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(href ?? 'no href');
});

test('Enter before the results arrive opens the first once they do', async ({ page }) => {
  await search(page, 'moving');
  const href = await options(page).first().getAttribute('href');
  await field(page).fill(WORD);
  await drawn(page, WORD);
  await field(page).fill('moving');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(href ?? 'no href');
});

test('Escape cancels an Enter that is waiting', async ({ page }) => {
  await openPage(page, DOCS);
  await opener(page).click();
  await expect(field(page)).toBeFocused();
  const release = await hold(page, '**/pagefind/**');
  await field(page).fill(WORD);
  await expect(page.locator('.pagefind-ui__message')).toContainText(WORD);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  release();
  await page.waitForLoadState('networkidle');
  await expect(page).toHaveURL(DOCS);
});

test('a click opens a result, and one with ⌘ or Ctrl opens it in a new tab', async ({
  page,
  context,
}) => {
  await search(page);
  const opened = context.waitForEvent('page');
  await options(page)
    .nth(1)
    .click({ modifiers: ['ControlOrMeta'] });
  await (await opened).close();
  await expect(dialog(page)).toBeVisible();
  const href = await options(page).nth(1).getAttribute('href');
  await options(page).nth(1).click();
  await expect(page).toHaveURL(href ?? 'no href');
});

test('the line of keys is for a mouse, and a phone has none', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await openPage(page, DOCS);
  await opener(page).click();
  const keys = dialog(page).locator('.search-keys');
  await expect(keys).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeHidden();
  await page.setViewportSize(PHONE);
  await expect(keys).toBeHidden();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();
});
