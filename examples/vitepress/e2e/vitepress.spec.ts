import { execFile, spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test as base } from '@playwright/test';

// What only a VitePress site can get wrong: it builds a page with Vue, moves between pages without a
// reload, puts all of a site's CSS on every page, and has one theme on a page.

type Theme = 'light' | 'dark';
const THEMES: Theme[] = ['light', 'dark'];
/** The example that the test runs on. These run on VitePress 1's, and on VitePress 2's beside it. */
const siteFolder = () =>
  fileURLToPath(new URL(`../../${test.info().project.name}/`, import.meta.url));
const isVitePress2 = () => test.info().project.name === 'vitepress-2';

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
  'Palette',
  'Color tokens',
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
      await expect(page.locator('.sg-ratio').first()).toHaveText(/^\d+\.\d$/);
      await expect(page.locator('.sg-swatch-hex').first()).toHaveText(/^#a3122a$/i);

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

  interface Seen {
    /** Frames with an app in the page. */
    frames: number;
    /** Ones where it showed, unstyled. */
    bare: number;
    /** Ones where it didn't show, or there was none. */
    blank: number;
  }

  /** Notes in each frame whether the app shows, and whether a style that only the kit gives is there. */
  async function watchApp(page: Page): Promise<() => Promise<Seen>> {
    await page.evaluate(() => {
      const seen = { frames: 0, bare: 0, blank: 0 };
      Object.assign(globalThis, { seen });
      const look = () => {
        const app = document.querySelector<HTMLElement>('.sg-app');
        const isVisible = app?.checkVisibility({ opacityProperty: true, visibilityProperty: true });
        if (app) seen.frames++;
        if (!isVisible) seen.blank++;
        else if (getComputedStyle(app!).display !== 'grid') seen.bare++;
        requestAnimationFrame(look);
      };
      look();
    });
    return () => page.evaluate(() => (globalThis as unknown as { seen: Seen }).seen);
  }

  /** Holds back the kit's stylesheet, which the browser has to ask for each time, as on some hosts. */
  const slowDown = (page: Page) =>
    page.route(KIT, async (route) => {
      await new Promise((done) => setTimeout(done, 700));
      const response = await route.fetch();
      const headers = { ...response.headers(), 'cache-control': 'max-age=0, must-revalidate' };
      await route.fulfill({ response, headers });
    });

  test('the app never shows before its stylesheet has loaded', async ({ page }) => {
    await slowDown(page);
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

  test('Back to the first entry leaves the page in view, and the reader in place', async ({
    page,
  }) => {
    await slowDown(page);
    let answers = 0;
    page.on('requestfinished', (request) => {
      if (KIT.test(request.url())) answers++;
    });
    await open(page, '/style-guide/');
    await navLinks(page).filter({ hasText: 'Writing' }).click();
    await expect(page).toHaveURL(/#writing$/);
    await expectAt(page, 'writing');
    const before = await scrolled(page);
    // The kit's own copy, which comes from the browser's cache on a page that no test is watching.
    await expect.poll(() => answers).toBe(2);
    await app(page).evaluate((el) => Object.assign(globalThis, { firstApp: el }));

    const seen = await watchApp(page);
    await page.goBack();
    await expect(page).toHaveURL(/\/style-guide\/$/);
    // VitePress draws the page again. If it stops doing that, this test has nothing to show.
    const isFirst = () =>
      app(page).evaluate((el) => el === (globalThis as unknown as { firstApp: Element }).firstApp);
    await expect.poll(isFirst).toBe(false);
    await expectReady(page);
    // Past the time that the stylesheet takes.
    await page.waitForTimeout(1000);
    const { frames, bare, blank } = await seen();
    expect(frames).toBeGreaterThan(10);
    expect({ bare, blank }).toEqual({ bare: 0, blank: 0 });
    // As in Astro, where the browser leaves the content alone.
    expect(await scrolled(page)).toBe(before);
    await expect(current(page)).toHaveText('Writing');

    // One stylesheet, and none once the reader leaves.
    const sheets = () =>
      page.evaluate(() => ({
        links: [...document.styleSheets].flatMap(({ href }) => href ?? []),
        copies: document.adoptedStyleSheets.length,
      }));
    expect((await sheets()).links.filter((href) => KIT.test(href))).toHaveLength(1);
    expect((await sheets()).copies).toBe(0);
    await leave(page);
    expect((await sheets()).links.filter((href) => KIT.test(href))).toEqual([]);
    expect((await sheets()).copies).toBe(0);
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

  test('the reader keeps the examples, the width, the place and the focus', async ({ page }) => {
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
    const dark = page
      .getByRole('group', { name: 'Examples' })
      .getByRole('button', { name: 'Dark' });
    await dark.focus();
    for (const names of [WITH_LATE, NAMES]) {
      // Not a real click, which would take the focus.
      await page.getByRole('button', { name: 'Toggle' }).evaluate((el: HTMLElement) => el.click());
      await expect(navLinks(page)).toHaveText(names);
      await expectReady(page);
      // Long enough for a jump that waits for the fonts.
      await page.waitForTimeout(300);
      await expect(app(page)).toHaveAttribute('data-sg-show', 'dark');
      await expect(dark).toBeFocused();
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

test.describe('what a <KeepAlive> brings back', () => {
  const press = (page: Page, name: string) => page.getByRole('button', { name }).click();
  const expectBadges = (page: Page) =>
    expect(page.locator('.sg-badge')).toHaveText([/\d\.\d:1$/, /\d\.\d:1$/]);

  test('a badge and a hex value are measured again', async ({ page }) => {
    await open(page, '/test/kept/');
    for (let round = 1; round <= 2; round++) {
      await expectBadges(page);
      await press(page, 'Swap');
      await expect(page.locator('.sg-hex')).toHaveText([/^#35210f$/i, /^#ebe2f1$/i]);
      await expect(page.locator('.sg-badge')).toHaveCount(0);
      await press(page, 'Swap');
    }
    await expectBadges(page);
  });

  test('a whole style guide stops while it is away, and then goes on', async ({ page }) => {
    await open(page, '/test/kept/');
    await navLinks(page).filter({ hasText: 'Last' }).click();
    await expectAt(page, 'last');
    for (let round = 1; round <= 2; round++) {
      await press(page, 'Close');
      await expect(app(page)).toHaveCount(0);
      // An error here, from a search that isn't in the page, fails the test.
      await page.keyboard.press('ControlOrMeta+k');
      await press(page, 'Open');
      await expectReady(page);
      await expect(app(page)).toHaveCSS('display', 'grid');
      await expectBadges(page);
      // The address still has the section.
      await expectAt(page, 'last');
      await expect(current(page)).toHaveText('Last');
      await page.keyboard.press('ControlOrMeta+k');
      await expect(page.getByRole('option')).toHaveText([/Value/, /Last/]);
      await page.keyboard.press('Escape');
    }
  });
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

test('an edit in `vitepress dev` shows on the open page, and the reader stays there', async ({
  page,
}) => {
  // A copy, so that the test never writes into the example. Not in test-results, where Vite sees no edits.
  // With links of its own, because the dev server keeps a cache in node_modules.
  const site = await realpath(await mkdtemp(join(tmpdir(), 'lookbooklet-dev-')));
  for (const path of ['.vitepress/config.ts', '.vitepress/theme', 'test/live', 'package.json'])
    // VitePress 2's example has links to parts of the other one's theme.
    await cp(join(siteFolder(), path), join(site, path), { recursive: true, dereference: true });
  // It looks for edits itself. A busy Mac can report them many seconds late, along with the copying above,
  // which reloads the page.
  const config = join(site, '.vitepress/config.ts');
  const written = await readFile(config, 'utf-8');
  const polling = written.replace(
    'vite: {',
    'vite: { server: { watch: { usePolling: true, interval: 100 } },',
  );
  expect(polling).not.toBe(written);
  await writeFile(config, polling);
  await mkdir(join(site, 'node_modules'));
  for (const name of ['vitepress', 'vitepress-lookbooklet', 'vue'])
    await symlink(
      await realpath(join(siteFolder(), 'node_modules', name)),
      join(site, 'node_modules', name),
      'junction',
    );

  const server = spawn(
    process.execPath,
    [join(site, 'node_modules/vitepress/bin/vitepress.js'), 'dev', '--port', '0'],
    { cwd: site, env: { ...process.env, NO_COLOR: '1' } },
  );
  try {
    const origin = await new Promise<string>((resolve, reject) => {
      let output = '';
      const read = (chunk: Buffer) => {
        output += String(chunk);
        const found = /http:\/\/localhost:\d+/.exec(output);
        if (found) resolve(found[0]);
      };
      server.stdout.on('data', read);
      server.stderr.on('data', read);
      server.on('exit', () => reject(new Error(output)));
    });
    // The first visit makes Vite prepare Vue, after which it may load the page again.
    await open(page, `${origin}/test/live/`);
    await page.waitForLoadState('networkidle');
    await expectReady(page);
    await page.evaluate(() => Object.assign(globalThis, { isSameDocument: true }));

    await page
      .getByRole('group', { name: 'Examples' })
      .getByRole('button', { name: 'Dark' })
      .click();
    await navLinks(page).filter({ hasText: 'Last' }).click();
    await expectAt(page, 'last');
    const place = () =>
      page.locator('#last').evaluate((el) => Math.round(el.getBoundingClientRect().top));
    const before = await place();

    const file = join(site, '.vitepress/theme/test-pages/LivePage.vue');
    let source = await readFile(file, 'utf-8');
    const edit = async (from: string, to: string) => {
      expect(source).toContain(from);
      source = source.replace(from, to);
      await writeFile(file, source);
    };
    const expectKept = async (names: string[]) => {
      await expect(navLinks(page)).toHaveText(names);
      await expectReady(page);
      await expect(app(page)).toHaveAttribute('data-sg-show', 'dark');
      await expect(current(page)).toHaveText(names.at(-1)!);
      await expect.poll(async () => Math.abs((await place()) - before)).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => 'isSameDocument' in globalThis), 'no reload').toBe(true);
    };
    // The template alone, then the script too, which makes Vue draw the component anew.
    await edit(
      '<Story title="Sized"',
      '<Story title="New">Written now.</Story><Story title="Sized"',
    );
    await expectKept(['Introduction', 'Links', 'New', 'Sized', 'Last']);
    await edit("ref('Last')", "ref('Final')");
    await expectKept(['Introduction', 'Links', 'New', 'Sized', 'Final']);
  } finally {
    // An open page would report that it lost the server.
    await page.goto('about:blank');
    const gone = new Promise((done) => server.once('exit', done));
    if (server.kill()) await gone;
    await rm(site, { recursive: true, force: true });
  }
});

for (const theme of THEMES) {
  test(`theme.css gives the kit VitePress's colors, and the site's own win, ${theme} page`, async ({
    page,
  }) => {
    // No page of the example imports it. It goes where a site's own CSS is: in the <head>, before the kit's.
    const css = await readFile(
      join(siteFolder(), 'node_modules/vitepress-lookbooklet/src/theme.css'),
      'utf-8',
    );
    await page.emulateMedia({ colorScheme: theme });
    await open(page, '/minimal/');
    const tokens = () =>
      app(page).evaluate((el) => {
        const style = getComputedStyle(el);
        const read = (name: string) => style.getPropertyValue(name);
        return {
          kit: ['--sg-page', '--sg-text', '--sg-mark', '--sg-fail', '--sg-font'].map(read),
          site: [
            '--vp-c-bg',
            '--vp-c-text-1',
            '--vp-c-brand-1',
            '--vp-c-danger-1',
            '--vp-font-family-base',
          ].map(read),
        };
      });
    const defaults = await tokens();
    expect(defaults.kit).not.toEqual(defaults.site);

    const add = (content: string) =>
      page.evaluate((content) => {
        const style = document.createElement('style');
        style.textContent = content;
        document.head.prepend(style);
      }, content);
    await add(css);
    const { kit, site } = await tokens();
    expect(kit).toEqual(site);
    expect(site.every(Boolean)).toBe(true);

    await add('.sg-theme { --sg-mark: rgb(1 2 3) }');
    expect((await tokens()).kit[2]).toBe('rgb(1 2 3)');
  });
}

test.describe('a site that lives in a folder', () => {
  // One after the other: both build the example, and VitePress has one folder for its working files.
  test.describe.configure({ mode: 'default' });

  for (const base of ['/nocturne/', './']) {
    test(`finds the stylesheet, and its links work, with the base ${base}`, async ({
      page,
    }, testInfo) => {
      test.skip(base === './' && !isVitePress2(), 'VitePress 1 has no relative base');
      const folder = testInfo.outputPath('dist');
      // The one site that's served has no `base`, so this builds another and answers for it below.
      await promisify(execFile)('pnpm', ['build', '--base', base, '--outDir', folder], {
        cwd: siteFolder(),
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
  }
});

test("text in a slot has the browser's own look, unless the site gives it another", async ({
  page,
}) => {
  await open(page, '/test/live/');
  const looks = await page
    .locator('.sg-note')
    .first()
    .evaluate((slot) => {
      // Nothing here that the example's own CSS is about.
      const html =
        '<h3>Three</h3><h4>Four</h4><ul><li>A</li></ul><ol><li>B</li></ol><dl><dt>C</dt><dd>D</dd></dl>' +
        '<pre>E</pre><hr>';
      const { fontSize } = getComputedStyle(slot);
      const read = (box: Element) =>
        [...box.querySelectorAll('*')].map((element) => {
          const style = element.ownerDocument.defaultView!.getComputedStyle(element);
          const sides = ['top', 'right', 'bottom', 'left'];
          const names = [
            'list-style-type',
            ...(/^h\d$/.test(element.localName) ? ['font-size', 'font-weight', 'line-height'] : []),
            ...sides.flatMap((side) => [
              `margin-${side}`,
              `padding-${side}`,
              `border-${side}-width`,
            ]),
          ];
          const values = names.map((name) => `${name}: ${style.getPropertyValue(name)}`);
          return `${element.localName} { ${values.join('; ')} }`;
        });

      slot.innerHTML = html;
      // A page with no CSS at all.
      const frame = document.createElement('iframe');
      document.body.append(frame);
      const { body } = frame.contentDocument!;
      body.style.fontSize = fontSize;
      body.innerHTML = html;
      return { slot: read(slot), plain: read(body) };
    });
  expect(looks.plain[0]).toContain('font-weight: 700');
  expect(looks.slot).toEqual(looks.plain);
});

test('a plain title in the introduction is larger than the text', async ({ page }) => {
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

test("VitePress's code groups have a choice of their own in each panel", async ({ page }) => {
  await open(page, '/test/tabs/');
  const panel = (theme: Theme) => page.locator(`[data-sg-panel="${theme}"]`);
  const choose = (theme: Theme, tab: string) =>
    panel(theme).locator('label').getByText(tab, { exact: true }).click();
  const expectChosen = async (theme: Theme, tab: string) => {
    await expect(panel(theme).locator('input:checked + label')).toHaveText(tab);
    await expect(panel(theme).locator('.blocks > .active')).toContainText(`${tab} `);
  };
  await expectChosen('light', 'npm');
  await expectChosen('dark', 'npm');

  await choose('dark', 'pnpm');
  await expectChosen('light', 'npm');
  await expectChosen('dark', 'pnpm');

  await choose('light', 'pnpm');
  await choose('dark', 'npm');
  await expectChosen('light', 'pnpm');
  await expectChosen('dark', 'npm');
});
