import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test as base } from '@playwright/test';

// What only a VitePress site can get wrong: it builds a page with Vue, moves between pages without a
// reload, puts all of a site's CSS on every page, and has one theme on a page.

type Theme = 'light' | 'dark';
const THEMES: Theme[] = ['light', 'dark'];

/** Messages that a test expects, because it makes something fail. */
const test = base.extend<{ expectedErrors: RegExp[]; noErrors: void }>({
  expectedErrors: [[], { option: true }],
  // Vue says in the console that the page it finds isn't the one it would draw, and goes on.
  noErrors: [
    async ({ page, expectedErrors }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(String(error)));
      page.on('console', (message) => {
        const text = message.text();
        if (message.type() === 'error' || text.includes('[Vue warn]')) errors.push(text);
      });
      await use();
      expect(errors.filter((text) => !expectedErrors.some((known) => known.test(text)))).toEqual(
        [],
      );
    },
    { auto: true },
  ],
});

/** The kit's stylesheet, by its address. */
const KIT = /\/lookbooklet\.[^/]*\.css$/;

/** Waits until the kit's scripts are done. */
async function expectReady(page: Page): Promise<void> {
  await expect(page.locator('.sg-app')).toHaveAttribute('data-sg-smooth', '');
  await expect(page.locator('[data-contrast]:not([data-pass])')).toHaveCount(0);
}

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expectReady(page);
}

const app = (page: Page) => page.locator('.sg-app');
const navLinks = (page: Page) => page.locator('.sg-nav-link');
const current = (page: Page) => page.locator('.sg-nav-link[aria-current]');
/** How far the content is scrolled. */
const scrolled = (page: Page) => page.locator('.sg-main').evaluate((main) => main.scrollTop);
/** The section's heading is in view, and the content has come to rest. */
const expectAt = (page: Page, id: string) =>
  expect
    .poll(
      () =>
        page.evaluate(async (id) => {
          const heading = document.getElementById(id)!;
          const top = () => heading.getBoundingClientRect().top;
          const before = top();
          await new Promise((done) => setTimeout(done, 150));
          if (top() !== before) return 'moving';
          const { bottom } = document.querySelector('.sg-toolbar')!.getBoundingClientRect();
          return before >= bottom && before < innerHeight ? 'in view' : `at ${before}`;
        }, id),
      { message: `#${id}` },
    )
    .toBe('in view');

/** Follows a link from the home page to the style guide, with no reload. */
async function arrive(page: Page): Promise<void> {
  await page.locator('.site-main').getByRole('link', { name: 'style guide' }).click();
  await expect(page).toHaveURL(/\/style-guide\/$/);
  await expectReady(page);
}

/** Goes back to the home page by the sidebar's own link, with no reload. */
async function leave(page: Page): Promise<void> {
  await page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Home' }).click();
  await expect(page.locator('.site-main h1')).toHaveText('Sunscreen for vampires');
}

const SECTIONS = [
  'Introduction',
  'Colors',
  'Type',
  'Writing',
  'Buttons',
  'UV warning',
  'Product card',
  'Text field',
];

test.describe('both themes on one page', () => {
  const colors = (page: Page, within: string) =>
    page
      .locator(`${within} [data-rule]`)
      .evaluateAll((all) =>
        all.map((element) => [element.dataset.rule!, getComputedStyle(element).color] as const),
      )
      .then((pairs) => Object.fromEntries(pairs));

  /** Sets the theme as VitePress does, and the attribute that some sites add. */
  const setTheme = (page: Page, theme: Theme) =>
    page.evaluate((theme) => {
      document.documentElement.classList.toggle('dark', theme === 'dark');
      document.documentElement.dataset.theme = theme;
    }, theme);

  for (const pageTheme of THEMES) {
    test(`each panel has the colors of a page in its theme, ${pageTheme} page`, async ({
      page,
    }) => {
      const expected = {} as Record<Theme, Record<string, string>>;
      await page.goto('/test/colors/');
      for (const theme of THEMES) {
        await setTheme(page, theme);
        expected[theme] = await colors(page, '.color-rules');
      }
      // Each rule has to do something in one theme, or it would prove nothing.
      const rules = Object.keys(expected.light);
      expect(rules).toHaveLength(16);
      for (const rule of rules) expect(expected.light[rule], rule).not.toBe(expected.dark[rule]);

      await open(page, '/test/colors/guide/');
      await setTheme(page, pageTheme);
      for (const theme of THEMES)
        expect(await colors(page, `[data-sg-panel="${theme}"]`), theme).toEqual(expected[theme]);
    });
  }

  test("the shop's own colors follow the panel, and its toggle changes only the page", async ({
    page,
  }) => {
    await open(page, '/style-guide/');
    const look = () =>
      page
        .locator('.sg-panel .button:not(.button-quiet), .sg-panel .uv-danger')
        .evaluateAll((all) => all.map((element) => getComputedStyle(element).backgroundColor));
    const before = await look();
    expect(new Set(before).size).toBeGreaterThan(2);
    const background = () => app(page).evaluate((el) => getComputedStyle(el).backgroundColor);
    const light = await background();
    await page.getByRole('switch', { name: 'Page dark theme' }).click();
    await expect.poll(background).not.toBe(light);
    expect(await look()).toEqual(before);
  });

  test('the choice of theme is kept, and the toggle shows it from the start', async ({ page }) => {
    const toggle = page.getByRole('switch', { name: 'Page dark theme' });
    await open(page, '/style-guide/');
    await expect(toggle).not.toBeChecked();
    await toggle.click();
    await expect(toggle).toBeChecked();
    await page.goto('/shop/');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(toggle).toBeChecked();
    // The stress page is dark for itself alone.
    await toggle.click();
    await page.goto('/stress/');
    await expectReady(page);
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await page.locator('.sg-links a').click();
    await expect(page.locator('.site-main')).toBeVisible();
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test("stories in the site's own components are in the sidebar", async ({ page }) => {
    await page.goto('/style-guide/');
    await expect(app(page)).toBeVisible();
    await expect(navLinks(page)).toHaveText(SECTIONS);
    await expect(page.locator('.sg-nav-group')).toHaveText(['Foundations', 'Components']);
    await expect(page.locator('.sg-crumb-title')).toHaveText('Introduction');
    await navLinks(page).filter({ hasText: 'Text field' }).click();
    await expect(page.locator('#text-field')).toBeInViewport();
  });

  test('the sidebar names the first section, with no introduction', async ({ page }) => {
    await page.goto('/minimal/');
    await expect(navLinks(page)).toHaveText(['Button']);
    await expect(page.locator('.sg-crumb-title')).toHaveText('Button');
  });
});

test.describe('coming and going', () => {
  /** Counts the listeners there are on the document and the window. */
  async function countListeners(page: Page): Promise<() => Promise<Record<string, number>>> {
    await page.addInitScript(() => {
      type Entry = { type: string; listener: unknown; capture: boolean };
      const live = new Map<EventTarget, Entry[]>([
        [window, []],
        [document, []],
      ]);
      Object.assign(globalThis, {
        liveListeners: () => {
          const counts: Record<string, number> = {};
          for (const [target, entries] of live) {
            for (const { type } of entries) {
              const key = `${target === window ? 'window' : 'document'} ${type}`;
              counts[key] = (counts[key] ?? 0) + 1;
            }
          }
          return counts;
        },
      });
      const { addEventListener, removeEventListener } = EventTarget.prototype;
      const captures = (options: unknown) =>
        typeof options === 'boolean'
          ? options
          : !!(options as AddEventListenerOptions | undefined)?.capture;
      const drop = (target: EventTarget, type: string, listener: unknown, capture: boolean) => {
        const entries = live.get(target);
        const index =
          entries?.findIndex(
            (entry) =>
              entry.type === type && entry.listener === listener && entry.capture === capture,
          ) ?? -1;
        if (index >= 0) entries!.splice(index, 1);
      };
      EventTarget.prototype.addEventListener = function (type, listener, options) {
        // A bare `addEventListener()` has no `this`, and means the window's.
        const target = this ?? window;
        const { once, signal } = (typeof options === 'object' ? options : {}) ?? {};
        const capture = captures(options);
        // Playwright adds some of its own as it clicks.
        const isFromSite = new Error().stack?.includes(location.origin);
        if (isFromSite && live.has(target) && listener && !signal?.aborted) {
          drop(target, type, listener, capture);
          live.get(target)!.push({ type, listener, capture });
          const gone = () => drop(target, type, listener, capture);
          if (signal) addEventListener.call(signal, 'abort', gone);
          if (once) addEventListener.call(target, type, gone, { once, capture });
        }
        addEventListener.call(target, type, listener, options);
      };
      EventTarget.prototype.removeEventListener = function (type, listener, options) {
        const target = this ?? window;
        drop(target, type, listener, captures(options));
        removeEventListener.call(target, type, listener, options);
      };
    });
    return () =>
      page.evaluate(() =>
        (globalThis as unknown as { liveListeners: () => Record<string, number> }).liveListeners(),
      );
  }

  test('three times, the style guide works, and nothing is left behind', async ({ page }) => {
    const listeners = await countListeners(page);
    await page.goto('/');
    // Somewhere else first, so that whatever VitePress adds on the way is there from the start.
    await page.getByRole('link', { name: 'FAQ' }).click();
    await expect(page.locator('.site-main h1')).toHaveText('FAQ');
    await page.getByRole('link', { name: 'Home' }).click();
    await expect(page.locator('.site-main h1')).toHaveText('Sunscreen for vampires');
    const before = await listeners();
    // The same document throughout, or there would be nothing to test.
    await page.evaluate(() => Object.assign(globalThis, { isSameDocument: true }));

    for (let visit = 1; visit <= 3; visit++) {
      await arrive(page);
      expect((await listeners())['document keydown'], 'the count works').toBeGreaterThan(
        before['document keydown'] ?? 0,
      );
      await expect(navLinks(page)).toHaveText(SECTIONS);
      await expect(current(page)).toHaveText('Introduction');
      expect(await scrolled(page), `visit ${visit}`).toBe(0);
      await expect(page.locator('.sg-badge').first()).toHaveText(/\d:1$/);
      await expect(page.locator('.sg-hex').first()).toHaveText(/^#35210f$/i);

      await navLinks(page).filter({ hasText: 'UV warning' }).click();
      await expect(page).toHaveURL(/#uv-warning$/);
      await expectAt(page, 'uv-warning');
      await expect(current(page)).toHaveText('UV warning');

      await page.keyboard.press('ControlOrMeta+k');
      await page.keyboard.type('coffin');
      const options = page.getByRole('option');
      await expect(options).toHaveCount(2);
      await options.filter({ hasText: 'Buttons' }).click();
      await expect(page).toHaveURL(/#buttons$/);
      await expect(current(page)).toHaveText('Buttons');

      await leave(page);
      expect(await listeners(), `after visit ${visit}`).toEqual(before);
      expect(await page.evaluate(() => 'isSameDocument' in globalThis)).toBe(true);
    }
  });

  /**
   * Holds back the kit's stylesheet, and notes in each frame whether the app shows. A frame counts as
   * unstyled until a style that only the kit gives has reached the app.
   */
  async function watchApp(page: Page): Promise<() => Promise<{ frames: number; bare: number }>> {
    await page.evaluate(() => {
      const seen = { frames: 0, bare: 0 };
      Object.assign(globalThis, { seen });
      const look = () => {
        const app = document.querySelector<HTMLElement>('.sg-app');
        if (app) {
          seen.frames++;
          const isVisible = app.checkVisibility({
            opacityProperty: true,
            visibilityProperty: true,
          });
          const isStyled = getComputedStyle(app).display === 'grid';
          if (isVisible && !isStyled) seen.bare++;
        }
        requestAnimationFrame(look);
      };
      look();
    });
    return () =>
      page.evaluate(
        () => (globalThis as unknown as { seen: { frames: number; bare: number } }).seen,
      );
  }

  test('the app never shows before its stylesheet has loaded', async ({ page }) => {
    await page.route(KIT, async (route) => {
      await new Promise((done) => setTimeout(done, 700));
      await route.continue();
    });
    await page.goto('/');
    const seen = await watchApp(page);
    await arrive(page);
    await expect(app(page)).toHaveCSS('display', 'grid');
    await expect(app(page)).toBeVisible();
    const { frames, bare } = await seen();
    expect(frames).toBeGreaterThan(10);
    expect(bare).toBe(0);
    // Not measured too early either, when nothing had a size.
    await expect(app(page)).toHaveAttribute('data-sg-show', 'both');
    await navLinks(page).filter({ hasText: 'Text field' }).click();
    await expectAt(page, 'text-field');
  });

  test.describe('with a stylesheet that fails to load', () => {
    test.use({ expectedErrors: [/Failed to load resource|lookbooklet.*\.css/i] });

    test('the app shows all the same', async ({ page }) => {
      await page.route(KIT, (route) => route.abort());
      await page.goto('/');
      await page.locator('.site-main').getByRole('link', { name: 'style guide' }).click();
      await expect(page.getByRole('heading', { name: 'Style guide', level: 1 })).toBeVisible();
      await expect(page.locator('.sg-panel .button').first()).toBeVisible();
    });
  });

  test('arriving at a section goes to it', async ({ page }) => {
    await page.goto('/');
    await page
      .locator('.site-main')
      .getByRole('link', { name: 'style guide' })
      .evaluate((link: HTMLAnchorElement) => (link.href = '/style-guide/#product-card'));
    await page.locator('.site-main').getByRole('link', { name: 'style guide' }).click();
    await expectReady(page);
    await expectAt(page, 'product-card');
    await expect(current(page)).toHaveText('Product card');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  // What the browser does with the content's own scroll is the same as in Astro: it goes to the section
  // of an entry that Back leads to, and leaves the content alone when the entry has none.
  test('Back and Forward end in the right place', async ({ page }) => {
    await page.goto('/');
    await arrive(page);
    for (const [name, id] of [
      ['Writing', 'writing'],
      ['Text field', 'text-field'],
    ] as const) {
      await navLinks(page).filter({ hasText: name }).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expectAt(page, id);
      await expect(current(page)).toHaveText(name);
    }

    await page.goBack();
    await expect(page).toHaveURL(/#writing$/);
    await expectAt(page, 'writing');
    await expect(current(page)).toHaveText('Writing');

    // VitePress draws the page again for this one.
    await page.goBack();
    await expect(page).toHaveURL(/\/style-guide\/$/);
    await expectReady(page);
    await expect(navLinks(page)).toHaveText(SECTIONS);
    await expect(current(page)).toHaveCount(1);

    await page.goBack();
    await expect(page.locator('.site-main h1')).toHaveText('Sunscreen for vampires');
    await expect(app(page)).toHaveCount(0);

    await page.goForward();
    await expect(page).toHaveURL(/\/style-guide\/$/);
    await expectReady(page);
    await expect(current(page)).toHaveText('Introduction');
    expect(await scrolled(page)).toBe(0);

    // It still works.
    await navLinks(page).filter({ hasText: 'Buttons' }).click();
    await expectAt(page, 'buttons');
    await expect(current(page)).toHaveText('Buttons');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});

test.describe('stories that change on an open page', () => {
  const press = (page: Page, name: string) => page.getByRole('button', { name }).click();
  const NAMES = ['Introduction', 'Links', 'Sized', 'Last'];
  const WITH_LATE = ['Introduction', 'Links', 'Sized', 'Late', 'Last'];

  /** What the search lists. */
  async function found(page: Page): Promise<string[]> {
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByRole('option').first()).toBeVisible();
    const names = await page.getByRole('option').allTextContents();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeHidden();
    return names.map((name) => name.trim());
  }

  test('one that comes late is in the sidebar and the search until it goes', async ({ page }) => {
    await open(page, '/test/live/');
    for (let round = 1; round <= 2; round++) {
      await expect(navLinks(page)).toHaveText(NAMES);
      expect(await found(page)).toEqual(NAMES);

      await press(page, 'Toggle');
      await expect(navLinks(page)).toHaveText(WITH_LATE);
      expect(await found(page)).toEqual(WITH_LATE);
      // One in each panel, each measured once.
      const late = page.locator('[data-sg-id="late"]');
      await expect(late.locator('.sg-badge')).toHaveText([/\d\.\d:1$/, /\d\.\d:1$/]);
      await expect(late.locator('.sg-hex')).toHaveText([/^#a3122a$/i, /^#ff7389$/i]);
      const badges = page.locator('.sg-badge');
      for (const text of await badges.allTextContents()) expect(text.match(/:1/g)).toHaveLength(1);
      const tips = await page
        .locator('.sg-tip')
        .evaluateAll((all) => all.map((tip) => tip.querySelectorAll('.sg-tip-chip').length));
      expect(tips).toEqual(tips.map(() => 1));

      await navLinks(page).filter({ hasText: 'Late' }).click();
      await expectAt(page, 'late');
      await expect(current(page)).toHaveText('Late');

      await press(page, 'Toggle');
      await expect(navLinks(page)).toHaveText(NAMES);
    }
    expect(await found(page)).toEqual(NAMES);
  });

  test('a new title replaces the old one everywhere', async ({ page }) => {
    await open(page, '/test/live/');
    await navLinks(page).filter({ hasText: 'Last' }).click();
    await expect(page.locator('.sg-crumb-title')).toHaveText('Last');
    await press(page, 'Rename');
    await expect(page.locator('#last')).toHaveText('Finale');
    await expect(navLinks(page)).toHaveText(['Introduction', 'Links', 'Sized', 'Finale']);
    await expect(page.locator('.sg-crumb-title')).toHaveText('Finale');
    expect(await found(page)).toEqual(['Introduction', 'Links', 'Sized', 'Finale']);
    await expect(page.locator('#last')).toHaveText('Finale');
  });

  test('the reader keeps the examples, the width and the place', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, '/test/live/#links');
    await page
      .getByRole('group', { name: 'Examples' })
      .getByRole('button', { name: 'Dark' })
      .click();
    const width = page.getByRole('group', { name: 'Sized width' });
    await width.getByRole('button', { name: 'Desktop' }).click();
    // Somewhere with no heading near, and with an address that says something else.
    await page
      .locator('#sized')
      .evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'start' }));
    await page
      .locator('.sg-main')
      .evaluate((main) => main.scrollBy({ top: 250, behavior: 'instant' }));
    await expect(current(page)).toHaveText('Sized');

    /** The places that the reader's section has been in, frame by frame. */
    await page.evaluate(() => {
      const places = new Set<number>();
      const shows = new Set<string>();
      Object.assign(globalThis, { places, shows });
      const look = () => {
        places.add(Math.round(document.getElementById('sized')!.getBoundingClientRect().top));
        shows.add(document.querySelector<HTMLElement>('.sg-app')!.dataset.sgShow ?? 'nothing');
        requestAnimationFrame(look);
      };
      look();
    });
    for (const names of [WITH_LATE, NAMES]) {
      await press(page, 'Toggle');
      await expect(navLinks(page)).toHaveText(names);
      await expectReady(page);
      // Long enough for a jump that waits for the fonts.
      await page.waitForTimeout(300);
      await expect(app(page)).toHaveAttribute('data-sg-show', 'dark');
      await expect(width.getByRole('button', { name: 'Desktop' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(current(page)).toHaveText('Sized');
    }
    const seen = await page.evaluate(() => {
      const { places, shows } = globalThis as unknown as Record<'places' | 'shows', Set<unknown>>;
      return { places: places.size, shows: [...shows] };
    });
    expect(seen).toEqual({ places: 1, shows: ['dark'] });
  });

  for (const [where, inside] of [
    ['a note', '[data-sg-id="links"] .sg-note'],
    ['a sample', '[data-sg-id="links"] .sg-panel >> nth=0'],
    ['a note that came late', '[data-sg-id="late"] .sg-note'],
  ] as const) {
    test(`a link in ${where} scrolls the content to its section`, async ({ page }) => {
      await open(page, '/test/live/');
      if (inside.includes('late')) await press(page, 'Toggle');
      await page.locator(inside).locator('.to-last').click();
      await expect(page).toHaveURL(/\/test\/live\/#last$/);
      await expectAt(page, 'last');
      await expect(current(page)).toHaveText('Last');
      expect(await scrolled(page)).toBeGreaterThan(400);
      // The window itself never moves.
      expect(await page.evaluate(() => scrollY)).toBe(0);
      expect((await page.locator('.sg-toolbar').boundingBox())!.y).toBe(0);
    });
  }
});

test.describe('stylesheets', () => {
  const GUIDES = ['/style-guide/', '/stress/', '/minimal/', '/test/live/', '/test/colors/guide/'];
  const PAGES = ['/', '/shop/', '/faq/', '/test/colors/'];

  test("only the style guides load the kit's, and every page loads the site's", async ({
    page,
  }) => {
    for (const path of [...PAGES, ...GUIDES]) {
      const isGuide = GUIDES.includes(path);
      await page.goto(path, { waitUntil: 'networkidle' });
      const sheets = await page.evaluate(() =>
        [...document.styleSheets].flatMap(({ href, cssRules }) =>
          href ? [{ path: new URL(href).pathname, rules: cssRules.length }] : [],
        ),
      );
      const kit = sheets.filter((sheet) => KIT.test(sheet.path));
      expect(kit, path).toHaveLength(isGuide ? 1 : 0);
      for (const { rules } of kit) expect(rules, path).toBeGreaterThan(5);
      expect(
        sheets.filter((sheet) => /\/assets\/style\./.test(sheet.path)),
        path,
      ).toHaveLength(1);
      await expect(page.locator('html'), path).toHaveCSS('--ink', /#(35210f|ebe2f1)/);
      expect(
        sheets.some((sheet) => sheet.path === '/stress.css'),
        path,
      ).toBe(path === '/stress/');
      // Not even ahead of time, for a page that a link goes to.
      const fetched = await page.evaluate(() =>
        performance.getEntriesByType('resource').map(({ name }) => new URL(name).pathname),
      );
      expect(
        fetched.some((name) => KIT.test(name)),
        path,
      ).toBe(isGuide);
    }
  });

  test('a page looks the same after a visit to a style guide', async ({ page }) => {
    const look = () =>
      page.locator('.site-main, .site-main *, body, html').evaluateAll((all) =>
        all.map((element) => {
          const style = getComputedStyle(element);
          return [...style].map((name) => `${name}: ${style.getPropertyValue(name)}`).join(';');
        }),
      );
    await page.goto('/');
    await page.mouse.move(0, 0);
    const before = await look();
    for (const go of [arrive, () => page.goto('/stress/')]) {
      await go(page);
      await expectReady(page);
      await page.locator('.sg-links a').first().click();
      await expect(page.locator('.site-main h1')).toHaveText('Sunscreen for vampires');
      await page.mouse.move(0, 0);
      await expect.poll(look).toEqual(before);
    }
  });
});

test('a site that lives in a folder finds the stylesheet, and its links work', async ({
  page,
}, testInfo) => {
  const folder = testInfo.outputPath('dist');
  // The one site that's served has no `base`, so this builds another and answers for it below.
  await promisify(execFile)('pnpm', ['build', '--base', '/nocturne/', '--outDir', folder], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
  });
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url());
    if (!pathname.startsWith('/nocturne/')) return route.fulfill({ status: 404 });
    const path = pathname.slice('/nocturne/'.length);
    return route.fulfill({ path: join(folder, path.replace(/(^|\/)$/, '$1index.html')) });
  });

  // A page's own address, then the same page through a link.
  await open(page, '/nocturne/style-guide/');
  await expect(app(page)).toHaveCSS('display', 'grid');
  await leave(page);
  await arrive(page);
  await expect(page).toHaveURL(/\/nocturne\/style-guide\/$/);
  await expect(app(page)).toHaveCSS('display', 'grid');
  const sheets = await page.evaluate(() =>
    [...document.styleSheets].flatMap(({ href }) => (href ? [new URL(href).pathname] : [])),
  );
  expect(sheets.filter((path) => KIT.test(path))).toEqual([
    expect.stringMatching(/^\/nocturne\/assets\//),
  ]);
  await navLinks(page).filter({ hasText: 'UV warning' }).click();
  await expect(page).toHaveURL(/\/nocturne\/style-guide\/#uv-warning$/);
  await expectAt(page, 'uv-warning');
});

test('titles, notes and lists in the slots have room, as they do elsewhere', async ({ page }) => {
  await open(page, '/test/live/');
  // VitePress sets every heading to the size of the text. This page's introduction has no class.
  const title = page.locator('.sg-intro h1');
  await expect(title).toHaveText('Stories that change');
  const size = await title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThan(24);
});

for (const theme of THEMES) {
  for (const path of ['/', '/shop/', '/faq/', '/style-guide/']) {
    for (const width of [1280, 320]) {
      test(`${path} fits and axe finds nothing, ${theme} page, ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(path);
        if (path === '/style-guide/') await expectReady(page);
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
}
