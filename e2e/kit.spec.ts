import AxeBuilder from '@axe-core/playwright';
import { expect, type JSHandle, type Locator, type Page, test } from '@playwright/test';
import { example, setTheme } from './example';

// The kit on an example's stress page (/stress/), whose stylesheet styles bare elements as heavily as
// it can. The kit's own parts have to ignore it, and the samples have to keep it.

const WIDE = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 800 };

test.use({ viewport: WIDE });

/** Opens a page of the example and waits until the kit's scripts are done. */
async function open(page: Page, path = '/stress/'): Promise<void> {
  await page.goto(path);
  await expect(page.locator('[data-contrast]:not([data-pass])')).toHaveCount(0);
  await expect(page.locator('.sg-app')).toHaveAttribute('data-sg-smooth', '');
}

/** Sets the browser's default font size, as a reader who needs large text does. */
async function setTextSize(page: Page, percent: number): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Page.setFontSizes', { fontSizes: { standard: 16 * (percent / 100) } });
}

/** Takes out every rule of the site's, which are the ones that don't name an `sg-` class. */
async function removeSiteStyles(page: Page): Promise<void> {
  const removed = await page.evaluate(() => {
    let count = 0;
    const clear = (place: CSSStyleSheet | CSSGroupingRule) => {
      for (let i = place.cssRules.length - 1; i >= 0; i--) {
        const rule = place.cssRules[i]!;
        // A layer of the site's can have both. VitePress 2's has a rule for the kit's slots in it.
        if (rule instanceof CSSLayerBlockRule) clear(rule);
        // vitepress-lookbooklet's plugin writes the panels' attribute into the site's own rules.
        if (rule.cssText.replaceAll('data-sg-panel', '').includes('sg-')) continue;
        place.deleteRule(i);
        count++;
      }
    };
    for (const sheet of document.styleSheets) clear(sheet);
    return count;
  });
  expect(removed, 'rules of the site taken out').toBeGreaterThan(15);
}

const NAV_LINK = '.sg-nav-link[href="#writing"]';
/** The kit's own text and controls. */
const PARTS = [
  '.sg-skip',
  '.sg-brand-title',
  '.sg-brand-subtitle',
  '.sg-about-button',
  '.sg-about-icon',
  '.sg-about',
  '.sg-about-logo',
  '.sg-about-mark',
  '.sg-about-word',
  '.sg-about-package',
  '.sg-about-name',
  '.sg-about-version',
  '.sg-about-link',
  '.sg-credit',
  '.sg-credit-mark',
  '.sg-top',
  '.sg-top-icon',
  '.sg-credit-link',
  '.sg-nav-group',
  '.sg-nav-group-link',
  '.sg-nav-list',
  '.sg-nav-item',
  NAV_LINK,
  '.sg-menu',
  '.sg-menu-icon',
  '.sg-collapse',
  '.sg-crumb-title',
  '.sg-samples-name',
  '.sg-choice[aria-pressed="true"]',
  '.sg-choice[aria-pressed="false"]',
  '.sg-switch',
  '.sg-switch .sg-choice:first-child',
  '.sg-switch .sg-choice:last-child',
  '.sg-choice-icon',
  '.sg-choice-name',
  '.sg-group-title',
  '.sg-title',
  '.sg-title-link',
  '.sg-panel-label',
  '.sg-badge[data-pass="true"]',
  '.sg-badge[data-pass="false"]',
  '.sg-hex',
  '.sg-tip',
  '.sg-tip-chip',
  '.sg-tip-title',
  '.sg-tip-body',
  '.sg-tip-ratio',
  '.sg-tip-note',
  '.sg-search-field',
  '.sg-search-field-name',
  '.sg-search-button',
  '.sg-key',
  '.sg-key-icon',
  '.sg-search',
  '.sg-search-bar',
  '.sg-search-input',
  '.sg-search-close',
  '.sg-search-esc',
  '.sg-search-x',
  '.sg-search-list',
  '.sg-search-option',
  '.sg-search-title',
  '.sg-search-in',
  '.sg-search-text',
  '.sg-search-mark',
  '.sg-search-hint',
];
/** Parts where only some styles count. */
const SOME_STYLES: Record<string, RegExp> = Object.fromEntries([
  // Boxes around what the site puts in, whose text and size are the site's.
  ...[
    '.sg-sidebar',
    '.sg-brand',
    '.sg-nav',
    '.sg-sidebar-end',
    '.sg-links',
    '.sg-toolbar',
    '.sg-toolbar-content',
    '.sg-samples',
    '.sg-choices',
    '.sg-widths',
    '.sg-main',
    '.sg-footer',
    '.sg-footer-content',
    '.sg-footer-site',
    '.sg-note',
  ].map((box) => [box, /^(background|border|display|margin|padding|position)/]),
  // The lines of the icons: they have no box, so the rest does nothing to them.
  ...['.sg-menu-line', '.sg-search-line', '.sg-choice-line', '.sg-about-line', '.sg-top-line'].map(
    (line) => [
      line,
      /^(animation|clip-path|color$|cx|cy|d$|display|fill|filter|mask|mix-blend|opacity|paint|r$|rotate|scale|stroke|transform$|transition|translate|visibility)/,
    ],
  ),
]);

/** These do nothing outside an icon, whose own lines are compared on them. */
const ICONS_ONLY = /^(fill|paint-order|stroke)/;

/**
 * Adds to `seen` each computed style of the first element that matches each part, and of its
 * pseudo-elements. They stay in the page, because there are more than 100,000.
 */
async function addStyles(seen: JSHandle<string[]>, parts: string[], state = ''): Promise<void> {
  await seen.evaluate(
    async (seen, { parts, state, iconsOnly }) => {
      // A color may still be fading, because of the pointer or the rules just taken out.
      await Promise.allSettled(document.getAnimations().map(({ finished }) => finished));
      for (const [part, some] of parts) {
        const element = document.querySelector(part);
        if (!element) throw new Error(`nothing matches ${part}`);
        for (const pseudo of ['', '::before', '::after', '::first-letter']) {
          const computed = getComputedStyle(element, pseudo || null);
          for (const name of computed) {
            if (name.startsWith('--') || !(some ? some.test(name) : !iconsOnly.test(name)))
              continue;
            seen.push(`${part}${pseudo}${state} { ${name}: ${computed.getPropertyValue(name)} }`);
          }
        }
      }
    },
    {
      parts: parts.map((part) => [part, SOME_STYLES[part]] as const),
      state,
      iconsOnly: ICONS_ONLY,
    },
  );
}

for (const [name, viewport] of Object.entries({ 'wide window': WIDE, phone: PHONE })) {
  test(`the site's styles don't reach the kit's parts, on a ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await open(page);
    // Leaves what it found in the dialog, whose parts are compared too.
    await page.keyboard.press('ControlOrMeta+k');
    await page.keyboard.type('wolfsbane');
    // Closing can move focus to the menu button, in an event that comes after the key press.
    const closed = await page.locator('.sg-search').evaluateHandle((dialog) => {
      const event = new Promise((done) => dialog.addEventListener('close', done, { once: true }));
      return { event };
    });
    await page.keyboard.press('Escape');
    await closed.evaluate(async ({ event }) => void (await event));
    await page.locator('.sg-skip').evaluate(() => (document.activeElement as HTMLElement).blur());

    const look = async () => {
      const seen = await page.evaluateHandle(() => [] as string[]);
      await addStyles(seen, [...PARTS, ...Object.keys(SOME_STYLES)]);
      for (const part of viewport === WIDE
        ? [NAV_LINK, '.sg-choice', '.sg-collapse']
        : ['.sg-menu', '.sg-switch']) {
        const target = page.locator(part).first();
        await target.hover();
        await addStyles(seen, [part], ':hover');
        await target.focus();
        await addStyles(seen, [part], ':hover:focus');
        await target.blur();
      }
      await page.mouse.move(0, 0);
      return seen;
    };

    const withSite = await look();
    await removeSiteStyles(page);
    const without = await look();
    const { count, changed } = await withSite.evaluate((withSite, without) => {
      const known = new Set(without);
      return { count: withSite.length, changed: withSite.filter((style) => !known.has(style)) };
    }, without);
    expect(count).toBeGreaterThan(100_000);
    expect(changed).toEqual([]);
    // The icons' shapes come from attributes, which a reset can drop with or without the site.
    await expect(page.locator('.sg-choice-line').first()).not.toHaveCSS('d', 'none');
  });
}

/** What sites do to `<html>` and `<body>` that would move, shrink or stretch the app. */
const PAGE_RULES = [
  'body { display: flex; align-items: center }',
  'body { display: grid; place-items: center }',
  'html { display: flex }',
  'html { display: grid; place-items: center }',
  'html, body { justify-items: center }',
  'html { max-width: 40rem; margin: 2rem auto; padding: 1rem }',
  'body { width: min(100% - 2rem, 60rem); margin-inline: auto }',
  'html { width: 60rem }',
  'html { min-width: 1400px }',
  'body { min-width: 1400px }',
  'html { height: 120vh }',
  'body { height: 120vh }',
  'html { min-height: 120vh }',
  'body { min-height: 120vh }',
  'html { border-top: 6px solid }',
  'body { border-top: 6px solid }',
  "body::before { content: ''; display: block; height: 6px }",
  "body::after { content: ''; display: block; height: 6px }",
  "html::before { content: ''; display: block; height: 6px }",
  "html::after { content: ''; display: block; height: 6px }",
  'body { float: left }',
  'body { columns: 2 }',
  'body { position: relative; top: 10px }',
  'body { transform: translateY(10px) }',
  'body { translate: 0 10px }',
  'body { rotate: 5deg }',
  'body { scale: 0.9 }',
];

for (const path of ['/stress/', '/minimal/']) {
  for (const [name, viewport] of Object.entries({ 'wide window': WIDE, phone: PHONE })) {
    test(`the app on ${path} fills a ${name}, whatever the site does to the page`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await open(page, path);
      const seen = await page.evaluate(
        (rules) => {
          const style = document.head.appendChild(document.createElement('style'));
          return rules.map((rule) => {
            style.textContent = rule;
            const { x, y, width, height } = document
              .querySelector('.sg-app')!
              .getBoundingClientRect();
            const { scrollWidth, scrollHeight } = document.documentElement;
            const scrolls = scrollWidth > innerWidth || scrollHeight > innerHeight;
            return { rule, x, y, width, height, scrolls };
          });
        },
        ['', ...PAGE_RULES],
      );
      expect(seen).toEqual(
        ['', ...PAGE_RULES].map((rule) => ({ rule, x: 0, y: 0, ...viewport, scrolls: false })),
      );
    });
  }
}

test.describe('a box of the site around the app', () => {
  /** Puts the app of /minimal/ in one. */
  async function openBoxed(page: Page, tag: string, css = ''): Promise<Locator> {
    await open(page, '/minimal/');
    await page.evaluate(
      ({ tag, css }) => {
        const app = document.querySelector('.sg-app')!;
        const box = document.createElement(tag);
        box.className = 'box';
        app.replaceWith(box);
        box.append('\n', app, '\n');
        document.head.appendChild(document.createElement('style')).textContent = css;
      },
      { tag, css },
    );
    return page.locator('.box');
  }

  const shows = (page: Page) => page.locator('.sg-app').evaluate((app) => app.checkVisibility());
  const expectFull = async (page: Page) => {
    expect(await page.locator('.sg-app').boundingBox()).toEqual({ x: 0, y: 0, ...WIDE });
    const scrolls = await page.evaluate(() => {
      const { scrollWidth, scrollHeight } = document.documentElement;
      return scrollWidth > innerWidth || scrollHeight > innerHeight;
    });
    expect(scrolls).toBe(false);
  };

  for (const css of [
    '.box { max-width: 40rem; margin: 2rem auto; padding: 1rem; border: 1px solid }',
    '.box { display: flex; align-items: center; justify-content: center; gap: 1rem }',
    '.box { display: flex; flex-flow: row-reverse wrap }',
    ".box { display: flex } .box::before { content: 'x' }",
    '.box { display: inline-flex }',
    '.box { display: inline-block }',
    '.box { display: table }',
    '.box { display: grid; grid-template-columns: 1fr 1fr; place-items: center }',
    'body { display: flex } .box { flex: 0 1 30rem; align-self: center }',
    'body { display: flex; flex-direction: column } .box { flex: 1 1 0px; overflow: hidden }',
    "body { display: grid; grid-template: 'a b' / 10rem 1fr } .box { grid-area: b }",
    'body { white-space: pre-line } .box { display: flex }',
  ]) {
    test(`moves nothing: ${css}`, async ({ page }) => {
      await openBoxed(page, 'div', css);
      await expectFull(page);
    });
  }

  for (const [name, css, hide, show] of [
    [
      'the `hidden` attribute',
      '',
      (box: HTMLElement) => box.setAttribute('hidden', ''),
      (box: HTMLElement) => box.removeAttribute('hidden'),
    ],
    [
      "a class of the site's",
      '.hidden { display: none }',
      (box: HTMLElement) => box.classList.add('hidden'),
      (box: HTMLElement) => box.classList.remove('hidden'),
    ],
    [
      'a class in a cascade layer, as Tailwind has',
      '@layer utilities { .hidden { display: none } }',
      (box: HTMLElement) => box.classList.add('hidden'),
      (box: HTMLElement) => box.classList.remove('hidden'),
    ],
  ] as const) {
    test(`hides it with ${name}, until the site shows it`, async ({ page }) => {
      const box = await openBoxed(page, 'div', css);
      await box.evaluate(hide);
      expect(await shows(page)).toBe(false);
      await box.evaluate(show);
      expect(await shows(page)).toBe(true);
      await expectFull(page);
    });
  }

  test('hides it with the `hidden` attribute on the page itself', async ({ page }) => {
    await open(page, '/minimal/');
    await page.evaluate(() => document.body.setAttribute('hidden', ''));
    expect(await shows(page)).toBe(false);
  });

  test('hides it while it is a closed dialog', async ({ page }) => {
    const box = await openBoxed(page, 'dialog');
    expect(await shows(page)).toBe(false);
    for (const open of ['show', 'showModal'] as const) {
      await box.evaluate((dialog: HTMLDialogElement, open) => dialog[open](), open);
      expect(await shows(page), open).toBe(true);
      await expectFull(page);
      await box.evaluate((dialog: HTMLDialogElement) => dialog.close());
      expect(await shows(page), open).toBe(false);
    }
  });

  test('hides it while it is a closed popover', async ({ page }) => {
    const box = await openBoxed(page, 'div');
    await box.evaluate((popover: HTMLElement) => (popover.popover = 'manual'));
    expect(await shows(page)).toBe(false);
    await box.evaluate((popover: HTMLElement) => popover.showPopover());
    expect(await shows(page)).toBe(true);
    await expectFull(page);
    await box.evaluate((popover: HTMLElement) => popover.hidePopover());
    expect(await shows(page)).toBe(false);
  });
});

test.describe('a style guide in a sample of another', () => {
  // Not `open`, which expects one app.
  const openNested = async (page: Page) => {
    await page.goto('/nested/');
    await expect(page.locator('.sg-app')).toHaveCount(2);
    await expect(page.locator('.sg-app').first()).toHaveAttribute('data-sg-smooth', '');
  };

  test('leaves the outer one its layout', async ({ page }) => {
    const size = { width: 1400, height: 900 };
    await page.setViewportSize(size);
    await openNested(page);
    const outer = page.locator('.sg-app').first();
    expect(await outer.boundingBox()).toEqual({ x: 0, y: 0, ...size });
    const sidebar = (await outer.locator('> .sg-sidebar').boundingBox())!;
    const main = (await outer.locator('> .sg-main').boundingBox())!;
    expect(sidebar).toMatchObject({ x: 0, y: 0, height: size.height });
    expect(main.x).toBe(sidebar.width);
    expect(main.x + main.width).toBe(size.width);
    // The content scrolls, and the page doesn't.
    expect(main.y + main.height).toBe(size.height);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(size.height);
  });

  test('a plain link in the sidebar takes the accent color under the pointer', async ({ page }) => {
    await openNested(page);
    const link = page.locator('.sg-links > a').first();
    const accent = await link.evaluate((el) => {
      const probe = el.parentElement!.appendChild(document.createElement('i'));
      probe.style.color = 'var(--sg-accent)';
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    });
    await expect(link).not.toHaveCSS('color', accent);
    await link.hover();
    await expect(link).toHaveCSS('color', accent);
  });

  test('a plain link in the introduction, a note or the footer looks like one', async ({
    page,
  }) => {
    await openNested(page);
    for (const theme of ['light', 'dark'] as const) {
      await setTheme(page, theme);
      const links = page.locator('.sg-intro a, .sg-note a, .sg-footer-site a');
      await expect(links).toHaveCount(3);
      const looks = await links.evaluateAll((all) =>
        all.map((link) => {
          // The browser's own, in the same place.
          const plain = link.parentElement!.appendChild(document.createElement('a'));
          plain.href = (link as HTMLAnchorElement).href;
          plain.style.all = 'revert';
          const [own, browsers] = [link, plain].map((element) => {
            const { color, textDecorationLine } = getComputedStyle(element);
            return { color, textDecorationLine };
          });
          plain.remove();
          return { own, browsers, text: getComputedStyle(link.parentElement!).color };
        }),
      );
      for (const { own, browsers, text } of looks) {
        expect(own, theme).toEqual(browsers);
        expect(own!.textDecorationLine).toBe('underline');
        expect(own!.color).not.toBe(text);
      }
    }
  });
});

// A sample's hidden label once made the page taller than the window, so a link moved the whole app.
test('a link in the sidebar scrolls the content, and the toolbar stays', async ({ page }) => {
  await open(page);
  for (const id of ['order-button', 'writing', 'hazards']) {
    await page.locator(`.sg-nav-link[href="#${id}"]`).click();
    await expect(page.locator(`#${id}`)).toBeInViewport();
    expect((await page.locator('.sg-toolbar').boundingBox())?.y, id).toBe(0);
  }
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('the whole guide prints, not just a window of it', async ({ page }) => {
  await open(page);
  await page.emulateMedia({ media: 'print' });
  const { body, content } = await page.evaluate(() => ({
    body: document.body.getBoundingClientRect().height,
    content: document.querySelector('.sg-content')!.getBoundingClientRect().height,
  }));
  expect(content).toBeGreaterThan(WIDE.height * 2);
  await expect(page.locator('.sg-top')).toBeHidden();
  expect(body).toBeGreaterThanOrEqual(content);
});

test("the kit's own cursors and line breaks win over the site's", async ({ page }) => {
  await open(page);
  for (const part of [
    '.sg-skip',
    '.sg-brand-title',
    '.sg-top',
    NAV_LINK,
    '.sg-title-link',
    '.sg-choice',
    '.sg-switch',
  ])
    await expect(page.locator(part).first()).toHaveCSS('cursor', 'pointer');
  await expect(page.locator('.sg-hex').first()).toHaveCSS('cursor', 'copy');
  for (const part of ['.sg-crumb-title', '.sg-tip-chip'])
    await expect(page.locator(part).first()).toHaveCSS('white-space', 'nowrap');
});

test('there is room between parts that touch', async ({ page }) => {
  await open(page);
  const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
  // A story with no note.
  const title = await box('#hazards');
  const panels = await box('[aria-labelledby="hazards"] .sg-panels');
  expect(panels.y - (title.y + title.height)).toBe(24);
  // Written on two lines, which Astro and Vue join.
  const badge = await box('.sg-badge');
  const hex = await box('.sg-hex');
  expect(hex.x - (badge.x + badge.width)).toBeGreaterThanOrEqual(4);
});

test("samples keep the site's styles", async ({ page }) => {
  await open(page);
  const sample = page.locator('.sg-sample', { hasText: 'Mirrors, crosses' }).first();
  const paragraph = sample.locator('p');
  await expect(paragraph).toHaveCSS('font-style', 'italic');
  await expect(paragraph).toHaveCSS('letter-spacing', '1.44px');
  await expect(sample.locator('a')).toHaveCSS('border-top', '3px dashed rgb(156, 15, 95)');
  const dropCap = await paragraph.evaluate((el) => getComputedStyle(el, '::first-letter').fontSize);
  expect(dropCap).toBe('54px');
});

test('each panel has its theme', async ({ page }) => {
  await open(page);
  for (const [theme, background, link] of [
    ['light', 'rgb(255, 255, 255)', 'rgb(156, 15, 95)'],
    ['dark', 'rgb(21, 23, 27)', 'rgb(255, 159, 208)'],
  ] as const) {
    const panel = page.locator(`.sg-panel.${theme}`, { hasText: 'Mirrors, crosses' });
    await expect(panel).toHaveCSS('color-scheme', theme);
    await expect(panel).toHaveCSS('background-color', background);
    await expect(panel.locator('a')).toHaveCSS('color', link);
    await expect(page.locator(`#order-${theme}`)).toHaveCount(1);
  }
});

test.describe('the control for which samples show', () => {
  const NARROW = { width: 1119, height: 800 };
  const JUST_WIDE = { width: 1120, height: 800 };
  const getSwitch = (page: Page) =>
    page.getByRole('switch', { name: 'Examples Dark', exact: true });
  const choice = (page: Page, name: string) =>
    page.getByRole('group', { name: 'Examples', exact: true }).getByRole('button', { name });
  const shown = (page: Page) => page.locator('.sg-panel:visible .sg-panel-label');

  for (const [name, viewport] of Object.entries({ 'narrow window': NARROW, phone: PHONE })) {
    test(`is one switch on a ${name}, and a press anywhere on it changes the theme`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await open(page);
      await expect(page.locator('.sg-samples').getByRole('button')).toHaveCount(0);
      const control = getSwitch(page);
      // The page is dark.
      await expect(control).toBeChecked();
      const { width, height } = (await control.boundingBox())!;

      // Both sides, the middle and the padding at each edge, whichever side is chosen.
      let dark = true;
      for (const x of [
        width * 0.25,
        width * 0.25,
        width * 0.75,
        width * 0.75,
        width / 2,
        2,
        width - 2,
      ]) {
        await control.click({ position: { x, y: height / 2 } });
        dark = !dark;
        await expect(control).toBeChecked({ checked: dark });
        await expect(page.locator('.sg-app')).toHaveAttribute(
          'data-sg-show',
          dark ? 'dark' : 'light',
        );
      }
      expect(new Set(await shown(page).allTextContents())).toEqual(new Set(['light']));

      // The room above and below counts too: 36px in all.
      const { x, y } = (await control.boundingBox())!;
      for (const edge of [y - 2.5, y + height + 2.5]) {
        await page.mouse.click(x + width / 2, edge);
        dark = !dark;
        await expect(control).toBeChecked({ checked: dark });
      }
    });
  }

  /** The choices that the control's fill is on, and whether it can be told from the page. */
  const fill = (page: Page, control: string) =>
    page.locator(control).evaluate((element) => {
      const { left, width, backgroundColor } = getComputedStyle(element, '::before');
      const near = (a: number, b: string) => Math.abs(a - parseFloat(b)) < 1;
      return {
        on: [...element.querySelectorAll<HTMLElement>('.sg-choice')]
          .filter((side) => near(side.offsetLeft, left) && near(side.offsetWidth, width))
          .map((side) => side.textContent.trim()),
        shows: backgroundColor !== getComputedStyle(element.closest('.sg-app')!).backgroundColor,
      };
    });

  for (const forcedColors of ['none', 'active'] as const) {
    test(`fills the chosen side, with forced colors ${forcedColors}`, async ({ page }) => {
      await page.emulateMedia({ forcedColors });
      for (const viewport of [NARROW, PHONE]) {
        await page.setViewportSize(viewport);
        await open(page);
        for (const name of ['Dark', 'Light', 'Dark']) {
          await expect.poll(() => fill(page, '.sg-switch')).toEqual({ on: [name], shows: true });
          await getSwitch(page).click();
        }
      }
      await page.setViewportSize(JUST_WIDE);
      for (const name of ['Dark', 'Both', 'Light']) {
        await choice(page, name).click();
        await expect.poll(() => fill(page, '.sg-choices')).toEqual({ on: [name], shows: true });
      }
    });
  }

  for (const [control, press, viewport] of [
    ['.sg-switch', '.sg-switch', NARROW],
    ['.sg-choices', '[data-sg-choose="light"]', JUST_WIDE],
  ] as const) {
    test(`slides the fill of ${control}, unless the reader wants less motion`, async ({ page }) => {
      await page.setViewportSize(viewport);
      /** What moves just after a press. */
      const moving = async () => {
        await open(page);
        return page.locator(control).evaluate((element, target) => {
          element.closest('.sg-app')!.querySelector<HTMLElement>(target)!.click();
          return element
            .getAnimations({ subtree: true })
            .map(({ effect }) => (effect as KeyframeEffect).pseudoElement);
        }, press);
      };
      expect(await moving()).toContain('::before');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      expect(await moving()).toEqual([]);
    });
  }

  test('is one tab stop when narrow, which Space and Enter change', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page);
    await page.locator('.sg-search-button').focus();
    await page.keyboard.press('Tab');
    const control = getSwitch(page);
    await expect(control).toBeFocused();
    await page.keyboard.press('Space');
    await expect(control).not.toBeChecked();
    await page.keyboard.press('Enter');
    await expect(control).toBeChecked();
    await page.keyboard.press('Tab');
    await expect(page.locator('.sg-samples :focus')).toHaveCount(0);
  });

  test('is three buttons when wide, each a tab stop', async ({ page }) => {
    await page.setViewportSize(JUST_WIDE);
    await open(page);
    await expectNameUnder(page, page.locator('.sg-choices'));
    await expect(page.getByRole('switch')).toHaveCount(0);
    await expect(choice(page, 'Both')).toHaveAttribute('aria-pressed', 'true');
    await choice(page, 'Light').focus();
    for (const name of ['Dark', 'Both']) {
      await page.keyboard.press('Tab');
      await expect(choice(page, name)).toBeFocused();
    }
    await page.keyboard.press('Tab');
    await expect(page.locator('.sg-samples :focus')).toHaveCount(0);
  });

  test('keeps the choice as the window crosses the width that fits both', async ({ page }) => {
    await page.setViewportSize(JUST_WIDE);
    await open(page);
    const app = page.locator('.sg-app');
    await expect(app).toHaveAttribute('data-sg-show', 'both');

    // Both is only put aside.
    await page.setViewportSize(NARROW);
    await expect(getSwitch(page)).toBeChecked();
    await expect(choice(page, 'Both')).toHaveCount(0);
    await page.setViewportSize(JUST_WIDE);
    await expect(app).toHaveAttribute('data-sg-show', 'both');

    // A picked theme stays, both ways.
    await page.setViewportSize(NARROW);
    await getSwitch(page).click();
    await page.setViewportSize(JUST_WIDE);
    await expect(choice(page, 'Light')).toHaveAttribute('aria-pressed', 'true');
    await choice(page, 'Dark').click();
    await page.setViewportSize(NARROW);
    await expect(getSwitch(page)).toBeChecked();
  });

  test('keeps keyboard focus as the window crosses that width', async ({ page }) => {
    await page.setViewportSize(JUST_WIDE);
    await open(page);
    await choice(page, 'Dark').focus();
    await page.setViewportSize(NARROW);
    await expect(getSwitch(page)).toBeFocused();
    await page.setViewportSize(JUST_WIDE);
    await expect(choice(page, 'Both')).toBeFocused();

    // To the chosen button, whichever it is.
    await page.setViewportSize(NARROW);
    await expect(getSwitch(page)).toBeFocused();
    await page.keyboard.press('Space');
    await page.setViewportSize(JUST_WIDE);
    await expect(choice(page, 'Light')).toBeFocused();

    // Focus anywhere else stays there.
    await page.locator(NAV_LINK).focus();
    await page.setViewportSize(NARROW);
    await expect(page.locator(NAV_LINK)).toBeFocused();
    await page.setViewportSize(JUST_WIDE);
    await expect(page.locator(NAV_LINK)).toBeFocused();
  });

  test('is hidden without JavaScript, as the hex values are', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL: baseURL!, javaScriptEnabled: false });
    const page = await context.newPage();
    for (const viewport of [WIDE, PHONE]) {
      await page.setViewportSize(viewport);
      await page.goto('/stress/');
      await expect(page.locator('.sg-samples')).toBeHidden();
      await expect(page.locator('.sg-widths')).toBeHidden();
      await expect(page.locator('[data-sg-search-open]:visible')).toHaveCount(0);
      await expect(page.locator('.sg-collapse')).toBeHidden();
      await expect(page.locator('.sg-hex').first()).toBeHidden();
    }
    await context.close();
  });
});

test.describe("a sample's Desktop and Mobile buttons", () => {
  const story = (page: Page) => page.locator('[data-sg-id="order-button"]');
  const button = (page: Page, name: string) =>
    page.getByRole('group', { name: 'Order button width' }).getByRole('button', { name });
  const boxes = async (page: Page, part: string) =>
    story(page)
      .locator(part)
      .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));

  test('draw it at either width, with room for the wide one', async ({ page }) => {
    await open(page);
    await expect(button(page, 'Mobile')).toHaveAttribute('aria-pressed', 'true');
    const [light, dark] = await boxes(page, '.sg-panel');
    expect(light!.y).toBe(dark!.y);
    expect((await boxes(page, '.sg-canvas'))[0]!.width).toBeLessThan(420);

    await button(page, 'Desktop').click();
    await expect(button(page, 'Desktop')).toHaveAttribute('aria-pressed', 'true');
    await expect(button(page, 'Mobile')).toHaveAttribute('aria-pressed', 'false');
    const wide = await boxes(page, '.sg-panel');
    expect(wide[1]!.y).toBeGreaterThan(wide[0]!.y);
    for (const canvas of await boxes(page, '.sg-canvas')) expect(canvas.width).toBeGreaterThan(700);
  });

  test("scroll a desktop's width where it doesn't fit, from the keyboard too", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page);
    const sample = story(page).locator('.sg-sample:visible');
    await expect(sample).not.toHaveAttribute('tabindex');

    await button(page, 'Desktop').click();
    await expect(sample).toHaveAttribute('tabindex', '0');
    await sample.focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => sample.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    const { violations } = await new AxeBuilder({ page })
      .include('[data-sg-id="order-button"]')
      .exclude('.sg-canvas')
      .analyze();
    expect(violations.map((v) => v.id)).toEqual([]);

    await button(page, 'Mobile').click();
    await expect(sample).not.toHaveAttribute('tabindex');
  });

  test("don't count as the section's text in the search", async ({ page }) => {
    await open(page);
    await page.keyboard.press('ControlOrMeta+k');
    await page.keyboard.type('desktop');
    await expect(page.locator('.sg-search-option')).toHaveCount(0);
  });
});

/** The Examples control's name is under it, centered, and inside the toolbar. */
async function expectNameUnder(page: Page, control: Locator): Promise<void> {
  const above = (await control.boundingBox())!;
  const name = (await page.locator('.sg-samples-name').boundingBox())!;
  const toolbar = (await page.locator('.sg-toolbar').boundingBox())!;
  expect(name.y).toBeGreaterThanOrEqual(above.y + above.height);
  expect(name.x + name.width / 2).toBeCloseTo(above.x + above.width / 2, 0);
  expect(above.y).toBeGreaterThanOrEqual(toolbar.y);
  expect(name.y + name.height).toBeLessThanOrEqual(toolbar.y + toolbar.height);
}

for (const percent of [100, 125, 150, 200]) {
  for (const width of [375, 320]) {
    test(`with ${percent}% text at ${width}px, the title, the links and the actions fit the drawer and the control names itself`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page);
      await setTextSize(page, percent);
      await expect(page.locator('html')).toHaveCSS('font-size', `${16 * (percent / 100)}px`);
      const control = page.getByRole('switch', { name: 'Examples Dark', exact: true });
      await expect(control).toBeVisible();
      await expectNameUnder(page, control);

      await page.locator('.sg-menu').click();
      // As wide as a word and an icon.
      await page
        .locator('.sg-actions button')
        .evaluate((el) => (el.style.cssText = 'width: 4rem; box-sizing: border-box'));
      const { brand, end, title, link, actions } = await page.evaluate(() => {
        const rect = (selector: string) =>
          document.querySelector(selector)!.getBoundingClientRect().toJSON() as DOMRect;
        return {
          brand: rect('.sg-brand'),
          end: rect('.sg-sidebar-end'),
          title: rect('.sg-about-button'),
          link: rect('.sg-links a'),
          actions: rect('.sg-actions button'),
        };
      });
      expect(link.right > actions.left && link.bottom > actions.top).toBe(false);
      for (const [box, part] of [
        [brand, title],
        [end, link],
        [end, actions],
      ] as const) {
        expect(part.left).toBeGreaterThanOrEqual(box.left);
        expect(part.right).toBeLessThanOrEqual(box.right);
        expect(part.top).toBeGreaterThanOrEqual(box.top);
        expect(part.bottom).toBeLessThanOrEqual(box.bottom);
      }
      if (percent === 100) expect(brand.height).toBe(64);
    });
  }
}

test('a long title stays in its bar, beside the logo', async ({ page }) => {
  await open(page);
  const fit = (name: string) =>
    page.evaluate((name) => {
      const title = document.querySelector<HTMLElement>('.sg-brand-title')!;
      title.textContent = name;
      title
        .closest<HTMLElement>('.sg-brand-text')!
        .style.setProperty('--sg-title-length', `${name.length}`);
      const text = document.createRange();
      text.selectNodeContents(title);
      const box = text.getBoundingClientRect();
      const bar = document.querySelector('.sg-brand')!.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(title).fontSize);
      const { top, height } = title.getBoundingClientRect();
      return { lines: Math.round(height / (size * 1.2)), gap: bar.right - box.right, size, top };
    }, name);
  expect(await fit('Nocturne')).toMatchObject({ lines: 1, size: 18 });
  const hyphen = await fit('mermaid-scenes');
  expect(hyphen.lines).toBe(1);
  expect(hyphen.gap).toBeGreaterThan(0);
  const domain = await fit('jasonworden.github.io');
  expect(domain.lines).toBeLessThanOrEqual(2);
  expect(domain.gap).toBeGreaterThan(0);
  const long = await fit('The design system of a shop with a very long name');
  expect(long.lines).toBe(2);
  expect(long.top).toBeGreaterThan(0);

  // With no line under the title, the menu's arrow is beside it.
  await open(page, '/minimal/');
  const alone = await fit('mermaid-scenes');
  expect(alone.lines).toBe(1);
  expect(alone.gap).toBeGreaterThan(0);
});

test('the sidebar is dark without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL: baseURL!,
    colorScheme: 'light',
    javaScriptEnabled: false,
    viewport: WIDE,
  });
  const page = await context.newPage();
  await page.goto('/stress/');
  // Mostly the default page color, with a little of the text's.
  await expect(page.locator('.sg-sidebar')).toHaveCSS(
    'background-color',
    /^color\(srgb 0\.1\d* 0\.1\d* 0\.1\d*\)$/,
  );
  await context.close();
});

test.describe('the button that hides the sidebar', () => {
  const button = (page: Page) => page.getByRole('button', { name: 'Sidebar', exact: true });
  const sidebar = (page: Page) => page.locator('.sg-sidebar');
  const mainBox = async (page: Page) => (await page.locator('.sg-main').boundingBox())!;

  // All but the tests of the slide itself look at where things end up.
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('gives the content its room, and brings it back, from the keyboard', async ({ page }) => {
    await open(page);
    await expect(button(page)).toHaveAttribute('aria-expanded', 'true');
    const before = await mainBox(page);
    await button(page).focus();
    await page.keyboard.press('Enter');
    await expect(sidebar(page)).toBeHidden();
    await expect(button(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(button(page)).toBeFocused();
    expect(await mainBox(page)).toMatchObject({ x: 0, width: WIDE.width });
    await page.keyboard.press('Enter');
    await expect(sidebar(page)).toBeVisible();
    await expect(button(page)).toHaveAttribute('aria-expanded', 'true');
    expect(await mainBox(page)).toEqual(before);
  });

  // toolbar.spec.ts checks that the name stays in line with the content.
  test("is beside the section's name", async ({ page }) => {
    await open(page);
    for (const width of [960, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      for (const press of [false, true, true]) {
        if (press) await button(page).click();
        const [icon, name] = await Promise.all(
          [button(page), page.locator('.sg-crumbs')].map(
            async (part) => (await part.boundingBox())!,
          ),
        );
        expect(icon!.x + icon!.width, `${width}px`).toBeLessThanOrEqual(name!.x);
        expect(icon!.x, `${width}px`).toBeGreaterThanOrEqual((await mainBox(page)).x);
      }
    }
  });

  test('keeps the section being read where it is', async ({ page }) => {
    await page.setViewportSize({ width: 960, height: 400 });
    await open(page);
    const heading = page.locator('#order-button');
    await heading.evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    const before = (await heading.boundingBox())!.y;
    for (let press = 0; press < 2; press++) {
      await button(page).click();
      expect((await heading.boundingBox())!.y).toBeCloseTo(before, 0);
    }
    await expect(page.locator('.sg-nav-link[aria-current]')).toBeInViewport();
  });

  test('leaves the search a button, and the drawer of a narrow window alone', async ({ page }) => {
    await open(page);
    await button(page).click();
    const search = page.getByRole('button', { name: 'Search', exact: true });
    await expect(search).toHaveCount(1);
    await search.click();
    await expect(page.locator('.sg-search')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(search).toBeFocused();

    await page.setViewportSize(PHONE);
    await expect(button(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Sections', exact: true }).click();
    await expect(sidebar(page)).toBeVisible();
    // Hidden again where it isn't a drawer.
    await page.setViewportSize(WIDE);
    await expect(sidebar(page)).toBeHidden();
    await button(page).click();
    await expect(sidebar(page)).toBeVisible();
  });

  test.describe('slides it', () => {
    test.use({ contextOptions: { reducedMotion: 'no-preference' } });

    /** Presses the button, and holds the slide at a share of its time. */
    const pressAndHold = (page: Page, share: number) =>
      page.evaluate((share) => {
        document.querySelector<HTMLElement>('[data-sg-collapse]')!.click();
        const slides = document.getAnimations().filter((one) => !(one instanceof CSSTransition));
        for (const one of slides) {
          one.pause();
          one.currentTime = Number(one.effect!.getComputedTiming().duration) * share;
        }
        return slides.length;
      }, share);
    const letGo = (page: Page) =>
      page.evaluate(async () => {
        for (const one of document.getAnimations()) one.finish();
        await new Promise(requestAnimationFrame);
      });
    const left = async (page: Page, selector: string) =>
      (await page.locator(selector).first().boundingBox())!.x;

    for (const width of [1280, 1920]) {
      test(`out and back in, with the content, at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 700 });
        await open(page);
        const heading = page.locator('#order-button');
        await heading.evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
        const { y } = (await heading.boundingBox())!;
        const places = async () => ({
          sidebar: await left(page, '.sg-sidebar'),
          name: await left(page, '.sg-crumbs'),
          examples: await left(page, '.sg-samples'),
          content: await left(page, '#order-button'),
        });
        const shown = await places();

        // It starts from where everything was, and the reader's place holds all the way.
        await pressAndHold(page, 0);
        expect(await places()).toEqual(shown);
        await letGo(page);
        await expect(sidebar(page)).toBeHidden();
        expect((await heading.boundingBox())!.y).toBeCloseTo(y, 0);
        const contentHidden = await left(page, '#order-button');
        expect(contentHidden).toBeLessThan(shown.content);

        await pressAndHold(page, 0.3);
        const half = await places();
        expect(half.sidebar).toBeGreaterThan(-272);
        expect(half.sidebar).toBeLessThan(0);
        expect(half.content).toBeGreaterThan(contentHidden);
        expect(half.content).toBeLessThan(shown.content);
        // toolbar.spec.ts checks that the name stays over the content.
        expect((await heading.boundingBox())!.y).toBeCloseTo(y, 0);
        await letGo(page);
        expect(await places()).toEqual(shown);
        // Nothing of the slide stays behind.
        expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      });
    }

    test('back from where it is when pressed half way', async ({ page }) => {
      await open(page);
      await pressAndHold(page, 0.3);
      const half = await left(page, '.sg-sidebar');
      expect(half).toBeLessThan(0);
      await pressAndHold(page, 0);
      expect(await left(page, '.sg-sidebar')).toBeCloseTo(half, 0);
      await letGo(page);
      expect(await left(page, '.sg-sidebar')).toBe(0);
    });

    test('not for a reader who wants less motion', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page);
      expect(await pressAndHold(page, 0)).toBe(0);
      await expect(sidebar(page)).toBeHidden();
    });
  });

  test('has nothing for axe to find', async ({ page }) => {
    await open(page);
    await button(page).click();
    const { violations } = await new AxeBuilder({ page }).include('.sg-toolbar').analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });
});

test.describe('the search', () => {
  const dialogOn = (page: Page) => page.getByRole('dialog', { name: 'Search' });
  const inputOn = (page: Page) => dialogOn(page).getByRole('combobox', { name: 'Search sections' });
  const optionsOn = (page: Page) => dialogOn(page).getByRole('option');
  const activeOn = (page: Page) => dialogOn(page).getByRole('option', { selected: true });

  test('leaves room between the keys and what they do', async ({ page }) => {
    await open(page);
    await page.keyboard.press('ControlOrMeta+k');
    const gaps = await page.locator('.sg-search-hint').evaluateAll((hints) =>
      hints.map((hint) => {
        const words = document.createRange();
        words.selectNodeContents(hint.lastChild!);
        const boxes = [...hint.querySelectorAll('.sg-key'), words].map((part) =>
          part.getBoundingClientRect(),
        );
        return boxes.slice(1).map((box, i) => Math.round(box.left - boxes[i]!.right));
      }),
    );
    expect(gaps).toEqual([[4, 8], [8], [8]]);
  });

  test('a click on the line of keys leaves focus in the text box', async ({ page }) => {
    await open(page);
    await page.keyboard.press('ControlOrMeta+k');
    await page.keyboard.type('b');
    await page.locator('.sg-search-keys .sg-key').first().click();
    await page.keyboard.type('u');
    await expect(page.locator('.sg-search input')).toHaveValue('bu');
  });

  test('centers each symbol in a square key', async ({ page }) => {
    await open(page);
    await page.keyboard.press('ControlOrMeta+k');
    const keys = await page.locator('.sg-search-keys .sg-key:has(svg)').evaluateAll((keys) =>
      keys.map((key) => {
        const box = key.getBoundingClientRect();
        const lines = [...key.querySelectorAll('polyline')].map((l) => l.getBoundingClientRect());
        const top = Math.min(...lines.map((line) => line.top));
        const bottom = Math.max(...lines.map((line) => line.bottom));
        const left = Math.min(...lines.map((line) => line.left));
        const right = Math.max(...lines.map((line) => line.right));
        return {
          square: box.width === box.height,
          down: Math.abs((top + bottom) / 2 - (box.top + box.bottom) / 2) < 0.25,
          across: Math.abs((left + right) / 2 - (box.left + box.right) / 2) < 0.25,
        };
      }),
    );
    expect(keys).toEqual(Array(3).fill({ square: true, down: true, across: true }));
  });

  test('opens and closes with the keys, and lists every section by group', async ({ page }) => {
    await open(page);
    await page.keyboard.press('ControlOrMeta+k');
    await expect(inputOn(page)).toBeFocused();
    await expect(optionsOn(page)).toHaveText([
      'Introduction',
      'Colors',
      'Writing',
      'Garlic & stakes > "holy water"',
      'Order button',
    ]);
    await expect(
      dialogOn(page).getByRole('group', { name: 'Components' }).getByRole('option'),
    ).toHaveCount(2);
    await page.keyboard.press('ControlOrMeta+k');
    await expect(dialogOn(page)).toBeHidden();
  });

  test('arrow keys go round the list, and Enter goes to the section', async ({ page }) => {
    await open(page);
    await page.keyboard.press('ControlOrMeta+k');
    await expect(activeOn(page)).toHaveText('Introduction');
    await page.keyboard.press('ArrowUp');
    await expect(activeOn(page)).toHaveText('Order button');
    await page.keyboard.press('ArrowDown');
    await expect(activeOn(page)).toHaveText('Introduction');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    const id = await activeOn(page).getAttribute('id');
    await expect(inputOn(page)).toHaveAttribute('aria-activedescendant', id!);
    await page.keyboard.press('Enter');

    await expect(dialogOn(page)).toBeHidden();
    await expect(page).toHaveURL(/#writing$/);
    await expect(page.locator('.sg-nav [aria-current]')).toHaveText('Writing');
    await expect(page.locator('#writing')).toBeInViewport();
    // Scrolling keys work from there.
    await expect(page.locator('.sg-main')).toBeFocused();
  });

  test("finds what's in a section, and shows where", async ({ page }) => {
    await open(page);
    await page.keyboard.press('ControlOrMeta+k');
    await page.keyboard.type('WOLFSBANE');
    await expect(optionsOn(page)).toHaveCount(1);
    await expect(optionsOn(page).locator('.sg-search-mark').first()).toHaveText('Wolfsbane', {
      ignoreCase: true,
    });
    await expect(dialogOn(page).getByRole('status')).toHaveText('1 section');
    await optionsOn(page).click();
    await expect(page).toHaveURL(/#hazards$/);
  });

  test('says so when nothing matches, and Enter then does nothing', async ({ page }) => {
    await open(page);
    await page.keyboard.press('ControlOrMeta+k');
    await page.keyboard.type('<b>pizza');
    await expect(dialogOn(page).getByRole('status')).toHaveText('No sections match “<b>pizza”.');
    await expect(inputOn(page)).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Enter');
    await expect(dialogOn(page)).toBeVisible();
    // It starts afresh the next time.
    await page.keyboard.press('Escape');
    await page.keyboard.press('ControlOrMeta+k');
    await expect(inputOn(page)).toHaveValue('');
    await expect(optionsOn(page)).toHaveCount(5);
  });

  test('a mouse at rest leaves the highlight where the keys put it', async ({ page }) => {
    await open(page);
    // Before the search opens, so it's there already when the list comes up under it.
    const [x, y] = [640, 130];
    await page.mouse.move(x, y);
    await page.keyboard.press('ControlOrMeta+k');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(activeOn(page)).toHaveText('Writing');
    // What WebKit sends when the list scrolls under a mouse that's still.
    const [left, top] = await page.evaluate(() => [window.screenX, window.screenY] as const);
    const at = { bubbles: true, pointerType: 'mouse', screenX: left + x, screenY: top + y };
    await optionsOn(page).first().dispatchEvent('pointermove', at);
    await expect(activeOn(page)).toHaveText('Writing');
    // A touch in between doesn't count as the mouse moving.
    const touch = { ...at, pointerType: 'touch', screenX: left };
    await optionsOn(page).first().dispatchEvent('pointermove', touch);
    await optionsOn(page).first().dispatchEvent('pointermove', at);
    await expect(activeOn(page)).toHaveText('Writing');
    await optionsOn(page).first().hover();
    await expect(activeOn(page)).toHaveText('Introduction');
  });

  test('a click outside or on Esc closes it, and focus goes back', async ({ page }) => {
    await open(page);
    const button = page.getByRole('button', { name: 'Search', exact: true });
    await button.click();
    await page.mouse.click(5, 5);
    await expect(dialogOn(page)).toBeHidden();
    await expect(button).toBeFocused();
    await button.click();
    await dialogOn(page).getByRole('button', { name: 'Esc to close' }).click();
    await expect(dialogOn(page)).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('has one button to close it: Esc at the bottom with room, else a cross at the top', async ({
    page,
  }) => {
    await open(page);
    for (const [width, height, name] of [
      [1280, 800, 'Esc to close'],
      [640, 480, 'Esc to close'],
      [639, 800, 'Close search'],
      [1280, 479, 'Close search'],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.keyboard.press('ControlOrMeta+k');
      // Also when there's nothing to move through.
      for (const query of ['', 'pizza']) {
        await inputOn(page).fill(query);
        await expect(dialogOn(page).getByRole('button'), `${width}x${height}`).toHaveCount(1);
        await expect(dialogOn(page).getByRole('button', { name })).toBeInViewport({ ratio: 1 });
      }
      await dialogOn(page).getByRole('button', { name }).click();
      await expect(dialogOn(page)).toBeHidden();
    }
  });

  test('leaves the keys alone while another dialog is open', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      const other = document.body.appendChild(document.createElement('dialog'));
      other.showModal();
    });
    await page.keyboard.press('ControlOrMeta+k');
    await expect(dialogOn(page)).toBeHidden();
  });

  test('one button opens it at every width, and it fits the window', async ({ page }) => {
    await open(page);
    for (const [width, height] of [
      [320, 568],
      [375, 800],
      [639, 800],
      [640, 800],
      [812, 375],
      [959, 800],
      [960, 800],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width, height });
      const button = page.getByRole('button', { name: 'Search', exact: true });
      await expect(button).toHaveCount(1);
      await button.click();
      await expect(inputOn(page)).toBeFocused();
      const box = (await dialogOn(page).boundingBox())!;
      if (width < 640) expect(box).toEqual({ x: 0, y: 0, width, height });
      expect(box.y, `${width}px`).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, `${width}px`).toBeLessThanOrEqual(height);
      expect(box.x * 2 + box.width, `centered at ${width}px`).toBeCloseTo(width, 0);
      const spill = await dialogOn(page).evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(spill, `${width}px`).toBeLessThanOrEqual(0);
      // The last one can be reached.
      await page.keyboard.press('ArrowUp');
      await expect(activeOn(page)).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Escape');
    }
  });

  test("the end of the list can be reached above a phone's keyboard", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    // What search-dialog.ts sets when a keyboard covers the rest.
    await dialogOn(page).evaluate((el) => el.style.setProperty('--sg-search-room', '260px'));
    await page.keyboard.press('ArrowUp');
    const last = (await activeOn(page).boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(260);
    // The dialog goes on behind it, so the page doesn't show around it.
    expect((await dialogOn(page).boundingBox())!.height).toBe(PHONE.height);
  });

  test('with large text on a phone it opens from the drawer', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page);
    await setTextSize(page, 200);
    await expect(page.locator('.sg-search-button')).toBeHidden();
    await page.locator('.sg-menu').click();
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.locator('.sg-sidebar')).toBeHidden();
    await expect(inputOn(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.sg-menu')).toBeFocused();
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`axe finds nothing in it, ${theme} page`, async ({ page }) => {
      await open(page);
      await setTheme(page, theme);
      await page.keyboard.press('ControlOrMeta+k');
      for (const query of ['', 'o', 'wolfsbane', 'pizza']) {
        await inputOn(page).fill(query);
        const { violations } = await new AxeBuilder({ page }).include('.sg-search').analyze();
        expect(
          violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
          query,
        ).toEqual([]);
      }
    });
  }
});

test.describe('a button that opened something, once that has closed', () => {
  const OPENERS = {
    'the search in the sidebar': { width: 1280, button: '.sg-search-field', opens: '.sg-search' },
    'the search in the toolbar': { width: 800, button: '.sg-search-button', opens: '.sg-search' },
    "the drawer's button": { width: 800, button: '.sg-menu', opens: '.sg-sidebar' },
    'the title': { width: 1280, button: '.sg-about-button', opens: '.sg-about' },
  };

  /**
   * What a browser does as the window loses focus and gets it back: the element hears `blur`, but stays
   * the page's active one. The tests' window never loses focus.
   */
  const switchWindows = async (page: Page) => {
    // How it starts, with ⌘ and Tab.
    await page.keyboard.press('Meta');
    await page.evaluate(() => {
      for (const type of ['blur', 'focus']) {
        document.activeElement!.dispatchEvent(new FocusEvent(type));
      }
    });
  };

  for (const [name, { width, button, opens }] of Object.entries(OPENERS)) {
    const openAndClose = async (page: Page, press: (opener: Locator) => Promise<void>) => {
      await press(page.locator(button));
      await expect(page.locator(opens)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator(opens)).toBeHidden();
      await expect(page.locator(button)).toBeFocused();
      // It says that it closed a moment later.
      await page.evaluate(() => new Promise(requestAnimationFrame));
    };
    const pressEnter = async (opener: Locator) => {
      await opener.focus();
      await opener.press('Enter');
    };

    test(`${name} has no focus ring when a pointer pressed it`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page);
      const opener = page.locator(button);
      // Twice, because the second press finds focus there already.
      for (let press = 0; press < 2; press++) {
        await openAndClose(page, (it) => it.click());
        await expect(opener).toHaveCSS('outline-style', 'none');
        await switchWindows(page);
        await switchWindows(page);
        await expect(opener).toBeFocused();
        await expect(opener).toHaveCSS('outline-style', 'none');
      }
      // The keyboard still gets one.
      await page.keyboard.press('Shift+Tab');
      await expect(opener).not.toBeFocused();
      await page.keyboard.press('Tab');
      await expect(opener).toBeFocused();
      await expect(opener).toHaveCSS('outline-style', 'solid');
    });

    test(`${name} has its focus ring when the keyboard pressed it`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page);
      await openAndClose(page, pressEnter);
      await switchWindows(page);
      await expect(page.locator(button)).toHaveCSS('outline-style', 'solid');
    });
  }

  for (const [press, outline] of [
    ['click', 'none'],
    ['Enter', 'solid'],
  ] as const) {
    test(`the drawer's button takes over from a search in the drawer, after ${press}`, async ({
      page,
    }) => {
      await page.setViewportSize(PHONE);
      await open(page);
      await setTextSize(page, 200);
      const menu = page.locator('.sg-menu');
      const search = page.locator('.sg-search-field');
      for (const button of [menu, search]) {
        if (press === 'click') await button.click();
        else {
          await button.focus();
          await button.press(press);
        }
      }
      await expect(page.locator('.sg-search')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(menu).toBeFocused();
      await expect(menu).toHaveCSS('outline-style', outline);
    });
  }
});

test("the kit's elements all have an sg- class first", async ({ page }) => {
  await open(page);
  const { count, others } = await page.evaluate(() => {
    // What the page puts in: its slots, its samples and the text of its plain story.
    const slots =
      '.sg-logo, .sg-actions, .sg-links, .sg-intro, .sg-footer-site, .sg-note, .sg-sample, .writing';
    const elements = [...document.querySelectorAll('.sg-app *')].filter(
      (element) =>
        element.closest('.sg-tip') ||
        (!element.parentElement!.closest(slots) && !element.matches('.writing')),
    );
    return {
      count: elements.length,
      others: elements
        .filter((element) => !element.classList[0]?.startsWith('sg-'))
        .map((element) => element.outerHTML),
    };
  });
  expect(count).toBeGreaterThan(80);
  expect(others).toEqual([]);
});

test.describe('the menu by the title', () => {
  const about = () => `About ${example().kit}`;
  const button = (page: Page) => page.getByRole('button', { name: new RegExp(`${about()}$`) });
  const menu = (page: Page) => page.getByRole('group', { name: about(), exact: true });

  test('opens under its button with the keyboard, and Escape closes it', async ({ page }) => {
    await open(page);
    await expect(menu(page)).toBeHidden();
    await button(page).focus();
    await page.keyboard.press('Enter');
    await expect(menu(page)).toBeVisible();
    const [above, below] = [(await button(page).boundingBox())!, (await menu(page).boundingBox())!];
    expect(below.y).toBeGreaterThanOrEqual(above.y + above.height);
    expect(below.y - (above.y + above.height)).toBeLessThan(16);
    for (const name of ['Add it to your site', 'See more style guides', "What's new"]) {
      await page.keyboard.press('Tab');
      await expect(menu(page).getByRole('link', { name })).toBeFocused();
    }
    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeHidden();
    await expect(button(page)).toBeFocused();
  });

  test('opens under its button, and stays in the sidebar, with no subtitle', async ({ page }) => {
    await open(page, '/minimal/');
    await button(page).click();
    const box = (await menu(page).boundingBox())!;
    const above = (await button(page).boundingBox())!;
    const sidebar = (await page.locator('.sg-sidebar').boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(above.y + above.height);
    expect(box.x + box.width).toBeLessThanOrEqual(sidebar.x + sidebar.width);
  });

  test('opens from the title too, and leaves the content where it is', async ({ page }) => {
    await open(page);
    await page.locator('#hazards').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    const scrolled = () => page.locator('.sg-main').evaluate((main) => main.scrollTop);
    const before = await scrolled();
    expect(before).toBeGreaterThan(0);
    for (const part of ['.sg-brand-title', '.sg-brand-subtitle']) {
      await page.locator(part).click();
      await expect(menu(page), part).toBeVisible();
      await page.locator(part).click();
      await expect(menu(page), part).toBeHidden();
    }
    expect(await scrolled()).toBe(before);
  });

  test('leaves the drawer open', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page);
    await page.locator('.sg-menu').click();
    await page.locator('.sg-brand-title').click();
    await expect(menu(page)).toBeVisible();
    await expect(page.locator('.sg-sidebar')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeHidden();
    await expect(page.locator('.sg-sidebar')).toBeVisible();
  });

  for (const path of ['/stress/', '/minimal/']) {
    for (const theme of ['light', 'dark'] as const) {
      test(`has nothing for axe to find on ${path}, ${theme} page`, async ({ page }) => {
        await open(page, path);
        await setTheme(page, theme);
        await button(page).click();
        await menu(page).getByRole('link', { name: 'Add it to your site' }).hover();
        const { violations } = await new AxeBuilder({ page })
          .include('.sg-about')
          .include('.sg-brand-text')
          .include('.sg-credit')
          .analyze();
        expect(violations.map((v) => v.id)).toEqual([]);
      });
    }
  }

  for (const width of [375, 320]) {
    test(`fits a ${width}px phone with 200% text`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page);
      await setTextSize(page, 200);
      await page.locator('.sg-menu').click();
      await button(page).click();
      const box = (await menu(page).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    });
  }
});

test('the credit is at the end of the footer, and under it on a phone', async ({ page }) => {
  await open(page);
  const link = (await page.locator('.sg-credit-link').boundingBox())!;
  expect(link.height).toBeGreaterThanOrEqual(24);
  // Both at once, because the content's height can still be changing.
  const measure = () =>
    page.locator('.sg-footer-content').evaluate((el) => {
      const [site, credit] = [...el.children].map((part) => part.getBoundingClientRect());
      const end = el.getBoundingClientRect().right - parseFloat(getComputedStyle(el).paddingRight);
      return { site: site!.toJSON(), credit: credit!.toJSON(), end };
    });
  const wide = await measure();
  expect(wide.credit.left).toBeGreaterThanOrEqual(wide.site.right);
  expect(wide.credit.right).toBeCloseTo(wide.end, 0);

  await page.locator('.sg-footer-site').evaluate((el) => el.append(' and more'.repeat(9)));
  await page.setViewportSize(PHONE);
  const phone = await measure();
  expect(phone.credit.top).toBeGreaterThanOrEqual(phone.site.bottom);
  expect(phone.credit.left).toBeCloseTo(phone.site.left, 0);
});

test.describe('the "Back to top" button', () => {
  const button = (page: Page) => page.getByRole('button', { name: 'Back to top', exact: true });
  const scrolled = (page: Page) => page.locator('.sg-main').evaluate((main) => main.scrollTop);
  const toEnd = (page: Page) =>
    page.locator('.sg-main').evaluate((main) => main.scrollTo({ top: 1e6, behavior: 'instant' }));

  // A phone, where the footer wraps, and windows with the sidebar as a drawer and beside it.
  for (const width of [320, 375, 800, 1280]) {
    test(`shows once the title is out of view, and covers no text at the end, ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page);
      await expect(page.locator('.sg-top')).toHaveCount(1);
      await expect(button(page)).toBeHidden();
      await toEnd(page);
      await expect(button(page)).toBeVisible();
      await expect(button(page)).toHaveCSS('translate', 'none');
      const { onTop, covers } = await button(page).evaluate((element) => {
        const box = element.getBoundingClientRect();
        const at = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        const covers: string[] = [];
        const texts = document.createTreeWalker(
          document.querySelector('.sg-main')!,
          NodeFilter.SHOW_TEXT,
        );
        while (texts.nextNode()) {
          const text = texts.currentNode as Text;
          const parent = text.parentElement!;
          if (!text.data.trim() || element.contains(text)) continue;
          if (!parent.checkVisibility({ visibilityProperty: true })) continue;
          const range = document.createRange();
          range.selectNodeContents(text);
          for (const line of range.getClientRects()) {
            if (
              line.width > 1 &&
              line.right > box.left &&
              line.left < box.right &&
              line.bottom > box.top &&
              line.top < box.bottom
            )
              covers.push(text.data.trim());
          }
        }
        return { onTop: element.contains(at), covers };
      });
      expect(onTop).toBe(true);
      expect(covers).toEqual([]);
    });
  }

  test('floats in the corner on the way down', async ({ page }) => {
    await open(page);
    await page.locator('#writing').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    await expect(button(page)).toHaveCSS('translate', 'none');
    const box = (await button(page).boundingBox())!;
    expect(WIDE.width - (box.x + box.width)).toBeLessThan(48);
    expect(WIDE.height - (box.y + box.height)).toBe(24);
  });

  test('goes to the very top, where it hides, and Tab goes on from the content', async ({
    page,
  }) => {
    await open(page);
    await toEnd(page);
    await button(page).focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => scrolled(page)).toBe(0);
    await expect(button(page)).toBeHidden();
    await expect(page.locator('.sg-main')).toBeFocused();
    await expect(page.locator('.sg-nav-link[aria-current]')).toHaveText('Introduction');
    await expect.poll(() => new URL(page.url()).hash).toBe('');
  });

  test('scrolls smoothly, unless the reader wants less motion', async ({ page }) => {
    const afterPress = async () => {
      await open(page);
      await toEnd(page);
      await expect(button(page)).toBeVisible();
      return page.locator('.sg-main').evaluate((main) => {
        main.querySelector<HTMLElement>('.sg-top')!.click();
        return main.scrollTop;
      });
    };
    expect(await afterPress()).toBeGreaterThan(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await afterPress()).toBe(0);
    // Not by its role, which it loses as it hides.
    await expect(page.locator('.sg-top')).toHaveCSS('transition-duration', '0s');
  });

  test('never shows where the title stays in view, and adds nothing to scroll', async ({
    page,
  }) => {
    await open(page, '/minimal/');
    const room = () =>
      page.locator('.sg-main').evaluate((main) => main.scrollHeight - main.clientHeight);
    const before = await room();
    await toEnd(page);
    await expect(page.locator('.sg-top')).toHaveCount(1);
    await expect(button(page)).toBeHidden();
    await page.locator('.sg-top').evaluate((element) => element.remove());
    expect(await room()).toBe(before);
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`has nothing for axe to find, ${theme} page`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page);
      await setTheme(page, theme);
      await toEnd(page);
      await expect(button(page)).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).include('.sg-top').analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
    });
  }
});

for (const theme of ['light', 'dark'] as const) {
  test(`its own text passes AA in colors that only just do on the page, ${theme} page`, async ({
    page,
  }) => {
    // axe skips what's scrolled out of view.
    await page.setViewportSize({ width: 1280, height: 6000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await setTheme(page, theme);
    // Each of these is between 4.5:1 and 4.7:1 on the page. The links are in the site's color.
    await page.addStyleTag({
      content: `
        .sg-theme.sg-theme {
          --sg-page: light-dark(#fbfaf6, #181c16);
          --sg-text: light-dark(#22281f, #eceee6);
          --sg-heading: var(--sg-text);
          --sg-muted: var(--sg-text);
          --sg-accent: light-dark(#3f7d58, #4f9068);
          --sg-mark: var(--sg-accent);
          --sg-fail: light-dark(#cc4036, #dc594f);
        }
        .sg-links a {
          color: var(--sg-accent) !important;
          -webkit-text-fill-color: currentcolor;
          -webkit-text-stroke: 0; /* axe takes the page's outline for the color */
        }
      `,
    });
    await page.locator('.sg-nav-link').last().click();
    await expect(page.locator('.sg-nav-link').last()).toHaveAttribute('aria-current', 'true');
    const tooFaint = async () => {
      const { violations } = await new AxeBuilder({ page })
        .withRules(['color-contrast'])
        .include('.sg-sidebar')
        .include('.sg-badge')
        .include('.sg-tip')
        .analyze();
      return violations.flatMap(({ nodes }) => nodes.map((node) => node.target.join(' ')));
    };
    expect(await tooFaint()).toEqual([]);
    await page.locator('.sg-nav-link').first().hover();
    expect(await tooFaint(), 'a section that the pointer is on').toEqual([]);
    for (const pass of ['true', 'false']) {
      const badge = page.locator(`.sg-badge[data-pass='${pass}']`).first();
      await badge.click();
      await expect(page.locator('.sg-tip:popover-open .sg-tip-chip')).toBeVisible();
      expect(await tooFaint(), 'a tip').toEqual([]);
    }
  });
}

test('titles show as written', async ({ page }) => {
  await open(page);
  const entry = page.locator('.sg-nav-link[href="#hazards"]');
  await expect(entry).toHaveText('Garlic & stakes > "holy water"');
  await entry.click();
  await expect(entry).toHaveAttribute('aria-current', 'true');
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.getElementById('hazards')!.getBoundingClientRect().top -
          document.querySelector('.sg-main')!.getBoundingClientRect().top,
      ),
    )
    // With its group's banner above it.
    .toBeLessThan(165);
});

test.describe("the settings for a group's banner and the # beside a title", () => {
  // `hazards` is the first section of its group, so its banner comes along when a link goes to it.
  const BANNER = '.sg-group-title:has(+ .sg-story #hazards)';

  const set = (page: Page, settings: string) =>
    page.addStyleTag({ content: `.sg-theme { ${settings} }` });

  /** The banner's height, its line's, and how far the handle's middle is below the line's top. */
  const measure = (page: Page) =>
    page.locator(BANNER).evaluate((banner) => {
      const handle = getComputedStyle(banner, '::before');
      return {
        height: banner.getBoundingClientRect().height,
        line: parseFloat(getComputedStyle(banner).borderBottomWidth),
        middle: -parseFloat(handle.bottom) - parseFloat(handle.height) / 2,
      };
    });

  test('start as the look the kit has without them', async ({ page }) => {
    await open(page);
    await set(page, '--sg-band-handle: block');
    expect(await measure(page)).toEqual({ height: 72, line: 4, middle: 2 });
    await expect(page.locator(BANNER)).toHaveCSS('padding', '12px 20px');
    // 3rem under the toolbar, then the banner and the 2.5rem under it.
    await expect(page.locator('#hazards')).toHaveCSS('scroll-margin-top', '160px');
  });

  for (const width of [1, 3, 8]) {
    test(`a line of ${width}px has the handle at its middle`, async ({ page }) => {
      await open(page);
      await set(page, `--sg-band-handle: block; --sg-band-edge-width: ${width}px`);
      expect(await measure(page)).toEqual({ height: 72, line: width, middle: width / 2 });
    });
  }

  // The banner's height is its padding and its line around the title's 2.4rem, or --sg-band-height.
  for (const [settings, { height, line, landing }] of [
    ['--sg-band-height: 0', { height: 66.4, line: 4, landing: 154.4 }],
    ['--sg-band-padding: 0', { height: 72, line: 4, landing: 160 }],
    // The handle is then at the middle of the banner's bottom edge.
    ['--sg-band-edge-width: 0', { height: 72, line: 0, landing: 160 }],
    [
      '--sg-band-height: 0; --sg-band-padding: 0; --sg-band-edge-width: 0',
      { height: 38.4, line: 0, landing: 126.4 },
    ],
    // Not lengths, so the defaults.
    [
      '--sg-band-height: none; --sg-band-padding: 10%; --sg-band-edge-width: thin',
      { height: 72, line: 4, landing: 160 },
    ],
  ] as const) {
    test(`the sizes can be anything: ${settings}`, async ({ page }) => {
      await open(page);
      await set(page, `--sg-band-handle: block; ${settings}`);
      const banner = await measure(page);
      expect(banner.height).toBeCloseTo(height, 1);
      expect(banner.line).toBe(line);
      expect(banner.middle).toBe(line / 2);
      const margin = await page
        .locator('#hazards')
        .evaluate((el) => parseFloat(getComputedStyle(el).scrollMarginTop));
      expect(margin).toBeCloseTo(landing, 1);
    });
  }

  for (const [name, settings, height] of [
    ['as it is', '', 72],
    // The title's line is 2.4rem, with 0.6rem on both sides.
    [
      'low',
      '--sg-band-height: 0rem; --sg-band-padding: 0.6rem; --sg-band-edge-width: 3px',
      38.4 + 19.2 + 3,
    ],
    // Its section lands below where a heading otherwise counts as being read.
    ['tall', '--sg-band-height: 10rem', 160],
  ] as const) {
    test(`a link to a group's first section shows its banner, ${name}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page);
      await set(page, settings);
      expect((await measure(page)).height).toBeCloseTo(height, 1);
      // The title keeps its place over the sections' titles.
      const left = (selector: string) =>
        page.locator(selector).evaluate((el) => {
          const { left } = el.getBoundingClientRect();
          return left + parseFloat(getComputedStyle(el).paddingLeft);
        });
      expect(await left(BANNER)).toBe(await left('#hazards'));

      const entry = page.locator('.sg-nav-link[href="#hazards"]');
      await entry.click();
      const underToolbar = () =>
        page
          .locator(BANNER)
          .evaluate(
            (banner) =>
              banner.getBoundingClientRect().top -
              document.querySelector('.sg-main')!.getBoundingClientRect().top,
          );
      await expect.poll(async () => Math.abs((await underToolbar()) - 48)).toBeLessThanOrEqual(1);
      // Still the section being read once the reader takes over, and not the one before it.
      await page.locator('.sg-main').dispatchEvent('pointerdown');
      await page.locator('.sg-main').dispatchEvent('scrollend');
      await expect(entry).toHaveAttribute('aria-current', 'true');
    });
  }

  test('the # has its own color until it is pointed at or focused', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await set(page, '--sg-muted: rgb(1, 2, 3); --sg-accent: rgb(4, 5, 6)');
    const link = page.locator('#hazards .sg-title-link');
    const hash = () => link.evaluate((el) => getComputedStyle(el, '::before').color);
    await expect.poll(hash).toBe('rgb(1, 2, 3)');
    // It takes the quieter text's color from where it is, not from .sg-theme.
    await page.addStyleTag({ content: '#hazards { --sg-muted: rgb(3, 2, 1) }' });
    await expect.poll(hash).toBe('rgb(3, 2, 1)');
    await set(page, '--sg-hash: rgb(7, 8, 9)');
    await expect.poll(hash).toBe('rgb(7, 8, 9)');
    await link.hover();
    await expect.poll(hash).toBe('rgb(4, 5, 6)');
    await page.mouse.move(0, 0);
    await expect.poll(hash).toBe('rgb(7, 8, 9)');
    // A key first, so that the focus counts as the keyboard's.
    await page.keyboard.press('Tab');
    await link.focus();
    await expect.poll(hash).toBe('rgb(4, 5, 6)');
  });

  test('with forced colors, the line keeps its width and is one color', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await open(page);
    await set(page, '--sg-band-edge-width: 3px; --sg-band-height: 0rem');
    const banner = page.locator(BANNER);
    await expect(banner).toHaveCSS('border-bottom-width', '3px');
    await expect(banner).toHaveCSS('border-image-source', 'none');
    await expect(banner).toHaveCSS('background-image', 'none');
  });
});

test('a minimal style guide', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page, '/minimal/');
  await expect(page.locator('.sg-nav-link')).toHaveText(['Button']);
  await expect(page.locator('nav')).toHaveCount(1);
  await expect(page.locator('.sg-logo, .sg-links, .sg-intro, .sg-footer-site')).toHaveCount(0);
  const app = page.locator('.sg-app');
  await expect(app).toHaveCSS('background-color', 'rgb(21, 23, 27)');
  await page.getByRole('switch', { name: 'Page dark theme' }).click();
  await expect(app).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.getByRole('switch', { name: 'Page dark theme' }).click();
  await expect(app).toHaveCSS('background-color', 'rgb(21, 23, 27)');
  // When nothing on the page says it has a dark theme, it's light, in a dark system too.
  await page.evaluate(example().clearTheme);
  await expect(app).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

for (const theme of ['light', 'dark'] as const) {
  for (const [path, viewport] of [
    ['/stress/', WIDE],
    ['/stress/', PHONE],
    ['/minimal/', WIDE],
  ] as const) {
    test(`axe finds nothing on ${path}, ${theme} page, ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await open(page, path);
      await setTheme(page, theme);
      // The site's own samples and links are ugly on purpose. The kit's badges and hex values in the
      // samples count.
      const { violations } = await new AxeBuilder({ page })
        .exclude('.sg-sample > :not([class^="sg-"])')
        .exclude('.sg-links > a')
        .analyze();
      expect(
        violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      ).toEqual([]);
      if (path === '/stress/') {
        await expect(page.locator('.sg-badge[data-pass="false"]')).toHaveText(['1.8:1', '2.3:1']);
      }
    });
  }
}
