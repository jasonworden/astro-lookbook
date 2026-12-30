import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  boxOf,
  DESKTOP,
  expectNoSidewaysScroll,
  HOME,
  openPage,
  PHONE,
  restPointer,
  showsFocus,
  styleOf,
} from './helpers';

const WIDTHS = [320, 390, 480, 700, 768, 1024, 1280, 1440];

const guide = (page: Page) => page.locator('.guide');
const examples = (page: Page) => page.getByRole('radiogroup', { name: 'Examples' });
const parts = (page: Page) => page.getByRole('radiogroup', { name: 'Parts of the style guide' });
const kits = (page: Page) => page.getByRole('radiogroup', { name: 'Your site is made with' });
const radio = (group: Locator, name: string) => group.getByRole('radio', { name, exact: true });
/** What a reader clicks or taps: the word, which is the radio button's label. */
const word = (group: Locator, name: string) => group.getByText(name, { exact: true });
const fileList = (page: Page, name: string) =>
  page.locator('.files').filter({ has: page.locator('.files-name', { hasText: name }) });

/** Each switch: its group, what each choice shows, and what it hides. */
const SWITCHES = [
  {
    name: 'the examples',
    group: examples,
    choices: {
      Light: { shows: '.guide-palette .is-light', hides: '.guide .is-dark' },
      Dark: { shows: '.guide-palette .is-dark', hides: '.guide .is-light' },
      Both: { shows: '.guide-palette .guide-panel', hides: '' },
    },
  },
  {
    name: 'the parts',
    group: parts,
    choices: {
      Palette: { shows: '.guide-palette', hides: '' },
      Buttons: { shows: '.guide-buttons', hides: '.guide-palette' },
      Type: { shows: '.guide-type', hides: '.guide-buttons' },
    },
  },
  {
    name: 'the kind of site',
    group: kits,
    choices: {
      Astro: { shows: '.files-astro', hides: '.files-vitepress' },
      Starlight: { shows: '.files-starlight', hides: '.files-astro' },
      VitePress: { shows: '.files-vitepress', hides: '.files-starlight' },
    },
  },
];

async function expectChoice(page: Page, { shows, hides }: { shows: string; hides: string }) {
  for (const part of await page.locator(shows).all()) await expect(part).toBeVisible();
  if (!hides) return;
  for (const part of await page.locator(hides).all()) await expect(part).toBeHidden();
}

test('says what it is, in order', async ({ page }) => {
  await page.goto(HOME);
  await expect(page).toHaveTitle('A style guide for your Astro or VitePress site | lookbooklet');
  // The drawn style guide has nothing here: its words aren't parts of this page.
  expect(await page.getByRole('main').getByRole('heading').allInnerTexts()).toEqual([
    'A style guide for your Astro or VitePress site.',
    'It’s a page, not another app.',
    'Contrast, measured',
    'Find any part',
    'See real ones',
    'Have your agent write it.',
    'Make a theme?',
  ]);
});

for (const { width } of [DESKTOP, PHONE]) {
  test(`the first 800 pixels have the headline, the command and the names at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(HOME);
    const main = page.getByRole('main');
    const names = main.getByRole('list', { name: 'Works with' });
    await expect(names.getByRole('listitem')).toHaveText(['Astro', 'Starlight', 'VitePress']);
    for (const part of [
      main.getByRole('heading', { level: 1 }),
      main.locator('copy-command').first(),
      names,
    ]) {
      expect((await boxOf(part)).bottom).toBeLessThanOrEqual(800);
    }
  });
}

test('leads to the other pages and the real style guides', async ({ page }) => {
  await page.goto(HOME);
  const main = page.getByRole('main');
  for (const [name, href] of [
    ['Or have your agent write it', '/agents/'],
    ['See a real one', '/style-guide/'],
    [/^jasonworden\.com/, 'https://jasonworden.com/style-guide/'],
    [/^mermaidlint\.com/, 'https://mermaidlint.com/style-guide/'],
    [/^Mermaid Scenes/, 'https://merfolk-scenes.jasonworden.com/style-guide'],
    ['Add one to your theme', '/theme-authors/'],
  ] as const) {
    await expect(main.getByRole('link', { name })).toHaveAttribute('href', href);
  }
});

for (const { name, group, choices } of SWITCHES) {
  test(`${name} change with a click`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await openPage(page, HOME);
    for (const [choice, result] of Object.entries(choices).reverse()) {
      await word(group(page), choice).click();
      await expect(radio(group(page), choice)).toBeChecked();
      await expectChoice(page, result);
      expect(await showsFocus(page)).toBe(false);
    }
  });

  test(`${name} change with the arrow keys, and are one stop for Tab`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await openPage(page, HOME);
    const own = group(page);
    const checked = own.getByRole('radio', { checked: true });
    await checked.focus();
    for (let step = 0; step < 3; step++) {
      await page.keyboard.press('ArrowRight');
      const choice = await checked.evaluate((input) => input.closest('label')?.textContent?.trim());
      await expect(checked).toBeFocused();
      const result = Object.entries(choices).find(([key]) => key === choice)?.[1];
      if (!result) throw new Error(`"${choice}" isn't a choice`);
      await expectChoice(page, result);
      const ring = await own
        .locator('label', { has: page.locator(':checked') })
        .evaluate((label) => getComputedStyle(label).outlineStyle);
      expect(ring).toBe('solid');
    }
    await page.keyboard.press('Tab');
    await expect(own.locator(':focus')).toHaveCount(0);
  });
}

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: PHONE });

  test('the switches change with a tap, and are tall enough for a thumb', async ({ page }) => {
    await openPage(page, HOME);
    // The sidebar has no room on a phone, as in the real one.
    await expect(parts(page)).toBeHidden();
    for (const { group, choices } of SWITCHES.filter(({ group }) => group !== parts)) {
      for (const [choice, result] of Object.entries(choices).reverse()) {
        const label = group(page).locator('label', { hasText: choice });
        expect((await boxOf(label)).height).toBeGreaterThanOrEqual(40);
        await label.tap();
        await expect(radio(group(page), choice)).toBeChecked();
        await expectChoice(page, result);
      }
    }
  });
});

test('the file lists are as tall as each other, so nothing below them moves', async ({ page }) => {
  for (const viewport of [DESKTOP, PHONE, { width: 320, height: 700 }]) {
    await page.setViewportSize(viewport);
    await page.goto(HOME);
    const heights = new Set<number>();
    for (const name of ['Astro', 'Starlight', 'VitePress']) {
      await word(kits(page), name).click();
      heights.add((await boxOf(page.locator('.file-switch'))).height);
    }
    expect(heights.size, `${viewport.width}px`).toBe(1);
  }
});

test.describe('Copy', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('copies each command by itself, and says so', async ({ page }) => {
    await page.goto(HOME);
    for (const command of [
      'npx lookbooklet init',
      '/plugin marketplace add jasonworden/lookbooklet',
      '/plugin install lookbooklet@lookbooklet',
    ]) {
      const button = page.getByRole('button', { name: `Copy ${command}` });
      await button.click();
      await expect(button).toContainText('Copied');
      await expect(page.getByRole('status').filter({ hasText: 'Copied' })).not.toHaveCount(0);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(command);
    }
  });

  test('works from the keyboard, with a ring that shows', async ({ page }) => {
    await page.goto(HOME);
    const button = page.getByRole('button', { name: 'Copy npx lookbooklet init' });
    await page.getByRole('heading', { level: 1 }).click();
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    expect(await showsFocus(page)).toBe(true);
    await page.keyboard.press('Enter');
    await expect(button).toContainText('Copied');
    await expect(button).toBeFocused();
  });
});

for (const [why, block] of [
  [
    'refused',
    () => {
      navigator.clipboard.writeText = () => Promise.reject(new DOMException('', 'NotAllowedError'));
    },
  ],
  ['missing', () => Reflect.deleteProperty(Navigator.prototype, 'clipboard')],
] as const) {
  test(`Copy with the clipboard ${why} selects the command and says which keys to press`, async ({
    page,
  }) => {
    await page.addInitScript(block);
    await page.goto(HOME);
    for (const command of ['npx lookbooklet init', '/plugin install lookbooklet@lookbooklet']) {
      const own = page.locator('copy-command').filter({ hasText: command });
      await own.getByRole('button').click();
      await expect(own.getByRole('status')).toHaveText(/^Press (⌘C|Ctrl C)$/);
      await expect(own.getByRole('button')).not.toContainText('Copied');
      expect(await page.evaluate(() => getSelection()?.toString())).toBe(command);
    }
  });
}

const refuse = () => {
  navigator.clipboard.writeText = () => Promise.reject(new DOMException('', 'NotAllowedError'));
};
const allow = () => {
  navigator.clipboard.writeText = () => Promise.resolve();
};
/** On both sides of where the buttons and the text change size. */
const COPY_WIDTHS = [320, 360, 390, 480, 768, 1280];
for (const [what, clipboard, userAgent, message] of [
  ['Copied', allow, 'Macintosh', 'Copied'],
  ['the keys on a Mac', refuse, 'Macintosh', 'Press ⌘C'],
  ['the keys elsewhere', refuse, 'Windows NT 10.0', 'Press Ctrl C'],
] as const) {
  test.describe(`Copy says ${what}`, () => {
    test.use({ userAgent });

    for (const width of COPY_WIDTHS) {
      test(`on the screen, and nothing moves, at ${width}px`, async ({ page }) => {
        await page.addInitScript(clipboard);
        await page.setViewportSize({ width, height: 800 });
        await openPage(page, HOME);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('copy-command')).toHaveCount(3);
        for (const own of await page.locator('copy-command').all()) {
          const parts = [own, own.locator('code'), own.getByRole('button')];
          // From the box's own corner, because the page scrolls to the button for the click.
          const sizes = async () => {
            const { x, y } = await boxOf(own);
            const boxes = await Promise.all(parts.map(boxOf));
            return boxes.map((box) => [box.x - x, box.y - y, box.width, box.height]);
          };
          await own.scrollIntoViewIfNeeded();
          const before = await sizes();
          await own.getByRole('button').click();
          const said = own.locator('[data-label]');
          await expect(said).toHaveText(message);
          await expect(said).toBeVisible();
          expect(await sizes()).toEqual(before);
          // All of it, in one line and inside the box.
          const [box, words] = [await boxOf(own), await boxOf(said)];
          expect(words.x).toBeGreaterThan(box.x);
          expect(words.right).toBeLessThan(box.right);
          expect(
            await said.evaluate((element) => {
              const range = document.createRange();
              range.selectNodeContents(element);
              return [range.getClientRects().length, element.scrollWidth - element.clientWidth];
            }),
          ).toEqual([1, 0]);
        }
      });
    }
  });
}

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: PHONE });

  test('a refused copy says that the command is selected, and names no keys', async ({ page }) => {
    await page.addInitScript(refuse);
    await openPage(page, HOME);
    for (const own of await page.locator('copy-command').all()) {
      const { height } = await boxOf(own);
      await own.getByRole('button').tap();
      await expect(own.locator('[data-label]')).toHaveText('Selected');
      await expect(own.locator('[data-label]')).toBeVisible();
      await expect(own.getByRole('status')).toHaveText('Selected');
      expect((await boxOf(own)).height).toBe(height);
      expect(await page.evaluate(() => getSelection()?.toString())).toBe(
        await own.locator('code').textContent(),
      );
      // A phone's own colors for a selection are black on dark blue here.
      const colors = await own.locator('code').evaluate((code) => {
        const { color, backgroundColor } = getComputedStyle(code, '::selection');
        return [color, backgroundColor];
      });
      expect(colors).toEqual(['rgb(28, 26, 23)', 'rgb(255, 208, 46)']);
    }
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const viewport of [DESKTOP, PHONE]) {
    test(`shows all three file lists under their names at ${viewport.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(HOME);
      await expect(kits(page)).toBeHidden();
      for (const [name, added] of [
        ['Astro', 1],
        ['Starlight', 1],
        ['VitePress', 3],
      ] as const) {
        const list = fileList(page, name);
        await expect(list.locator('.files-name')).toBeVisible();
        await expect(list.locator('.is-added')).toHaveCount(added);
        for (const file of await list.locator('li').all()) await expect(file).toBeVisible();
      }
    });
  }

  test('the command can be selected, and the drawn style guide still works', async ({ page }) => {
    await page.goto(HOME);
    await page.locator('copy-command code').first().click({ clickCount: 3 });
    // `evaluate` works in a page that runs no scripts of its own.
    expect(await page.evaluate(() => getSelection()?.toString().trim())).toBe(
      'npx lookbooklet init',
    );
    await word(examples(page), 'Dark').click();
    for (const panel of await page.locator('.guide .is-light').all()) {
      await expect(panel).toBeHidden();
    }
  });
});

test('loads no framework and nothing from elsewhere', async ({ page }) => {
  const requests: string[] = [];
  const scripts: Promise<string>[] = [];
  page.on('request', (request) => requests.push(request.url()));
  page.on('response', (response) => {
    // Pagefind's search field, which every page loads once it's idle, is made with Svelte.
    if (response.url().includes('/ui-core.')) return;
    if (response.request().resourceType() === 'script') scripts.push(response.text());
  });
  await openPage(page, HOME);
  await page.evaluate(() => scrollTo({ top: 99999, behavior: 'instant' }));
  await page.waitForLoadState('networkidle');
  const { origin } = new URL(page.url());
  expect(requests.filter((url) => !url.startsWith(origin) && !url.startsWith('data:'))).toEqual([]);
  await expect(page.locator('astro-island')).toHaveCount(0);
  const code = (await Promise.all(scripts)).join('\n');
  expect(code.length).toBeGreaterThan(0);
  expect(code).not.toMatch(/__REACT_DEVTOOLS|__vue_app__|__svelte|preact|createSignal/);
});

test('the pictures of real style guides load late, small and with room kept for them', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await page.goto(HOME);
  const pictures = page.getByRole('main').getByRole('img').and(page.locator('img'));
  await expect(pictures).toHaveCount(3);
  for (const picture of await pictures.all()) {
    await expect(picture).toHaveAttribute('loading', 'lazy');
    await expect(picture).toHaveAttribute('width', /^\d+$/);
    await expect(picture).toHaveAttribute('height', /^\d+$/);
    await expect(picture).toHaveAttribute('alt', /^The style guide (of|on) /);
    const before = await boxOf(picture);
    await picture.scrollIntoViewIfNeeded();
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeTruthy();
    const { width, height } = await boxOf(picture);
    expect([width, height]).toEqual([before.width, before.height]);
    const source = await picture.evaluate((img: HTMLImageElement) => img.currentSrc);
    const response = await page.request.get(source);
    expect(response.headers()['content-type']).toMatch(/^image\/(avif|webp)$/);
    expect((await response.body()).length).toBeLessThan(80_000);
  }
});

for (const width of WIDTHS) {
  test(`fits, with no heading that ends in a lone word, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openPage(page, HOME);
    await page.evaluate(() => document.fonts.ready);
    await expectNoSidewaysScroll(page);
    // Nothing is wider than what it's in, apart from the drawn page, which its window cuts off.
    const cut = await page
      .getByRole('main')
      .evaluate((main) =>
        [...main.querySelectorAll<HTMLElement>('*')]
          .filter(
            (element) =>
              element.clientWidth > 1 &&
              getComputedStyle(element).display !== 'inline' &&
              element.scrollWidth > element.clientWidth + 1,
          )
          .map((element) => `${element.tagName}.${element.className}`),
      );
    expect(cut).toEqual([]);
    const alone = await page.getByRole('main').evaluate((main) =>
      [...main.querySelectorAll('h1, h2')]
        .filter((heading) => {
          const text = heading.firstChild;
          if (!text?.textContent) return false;
          const range = document.createRange();
          const start = text.textContent.trimEnd().lastIndexOf(' ');
          range.setStart(text, start - 1);
          range.setEnd(text, start);
          const before = range.getBoundingClientRect().top;
          range.setStart(text, start + 1);
          range.setEnd(text, start + 2);
          return Math.abs(range.getBoundingClientRect().top - before) > 4;
        })
        .map(({ textContent }) => textContent),
    );
    expect(alone).toEqual([]);
  });
}

test('nothing keeps a hover style once the pointer has left', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await openPage(page, HOME);
  const controls = page.getByRole('main').locator('a, button, label').filter({ visible: true });
  expect(await controls.count()).toBeGreaterThan(14);
  for (const control of await controls.all()) {
    await control.scrollIntoViewIfNeeded();
    await restPointer(page);
    const before = await styleOf(control);
    await control.hover();
    await restPointer(page);
    expect(await styleOf(control)).toEqual(before);
  }
});

for (const colorScheme of ['light', 'dark'] as const) {
  for (const width of [1280, 390]) {
    test(`axe finds nothing with any choice at ${width}px, ${colorScheme} theme`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme });
      await openPage(page, HOME);
      for (const choice of [0, 1, 2]) {
        for (const { group, choices } of SWITCHES) {
          const name = Object.keys(choices)[choice] ?? '';
          if (await group(page).isVisible()) await word(group(page), name).click();
        }
        await restPointer(page);
        const { violations } = await new AxeBuilder({ page }).include('main').analyze();
        expect(violations).toEqual([]);
      }
    });
  }
}

test('the drawn window has one of its two layouts at every width', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto(HOME);
  // Between 31.99rem and 32rem too, which a window has when the browser is zoomed.
  for (const [width, columns, type] of [
    [511.5, 2, 'none'],
    [511.9, 2, 'none'],
    [512, 4, 'grid'],
  ] as const) {
    await guide(page).evaluate((element, size) => {
      element.style.width = `${size}px`;
    }, width);
    const found = await guide(page).evaluate((element) => {
      const style = (selector: string) => {
        const part = element.querySelector(selector);
        if (!part) throw new Error(`There is no ${selector}`);
        return getComputedStyle(part);
      };
      return [
        style('.guide-swatches').gridTemplateColumns.split(' ').length,
        style('.guide-type').display,
      ];
    });
    expect(found, `${width}px`).toEqual([columns, type]);
  }
});

test('the drawn window is a picture for search and for the outline', async ({ page }) => {
  await page.goto(HOME);
  await expect(guide(page).getByRole('heading')).toHaveCount(0);
  await expect(guide(page).getByRole('link')).toHaveCount(0);
  await expect(guide(page)).toHaveAttribute('data-pagefind-ignore', '');
  // Its search can't be used, so a screen reader hears nothing of it.
  const heard = await guide(page).ariaSnapshot();
  expect(heard).toContain('Palette');
  expect(heard).not.toMatch(/Search|K$/m);
});
