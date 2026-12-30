// The two packages draw the same thing, and one of them does on two versions of VitePress. Each example
// has the same four style guides, so their HTML and the look of the kit's parts have to be the same. A
// difference belongs in a package or an example, and not in ALLOWED.
import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';

/** The examples that are held to the first one, `basic`, which is Astro's. */
const OTHERS = ['vitepress', 'vitepress-2'] as const;
/** The site with one theme, in each kit. */
const ONE_THEME = ['one-theme', 'vitepress-one-theme'] as const;
type Name = 'basic' | (typeof OTHERS)[number] | (typeof ONE_THEME)[number];
const kitOf = (name: Name) => (name.startsWith('vitepress') ? 'vitepress' : 'astro');
/** Where a kit's words are in `ALLOWED.words`. */
const sideOf = (name: Name) => (kitOf(name) === 'astro' ? 0 : 1);

const urlOf = (name: Name, path: string) =>
  `${(test.info().project.metadata as Record<Name, string>)[name]}${path}`;

const packageOf = async (folder: string) =>
  JSON.parse(
    await readFile(new URL(`../packages/${folder}/package.json`, import.meta.url), 'utf-8'),
  ) as { homepage: string; version: string };

const astro = await packageOf('astro');
const vitepress = await packageOf('vitepress');

/**
 * The only differences there may be. Vue's and Astro's own marks (comments, `data-v-*` and
 * `data-astro-cid-*`), white space between elements and the order of attributes don't count either.
 */
const ALLOWED = {
  /** Names, links and version. The longest first, because one can hold another. */
  words: [
    ['astro-lookbooklet', 'vitepress-lookbooklet', '{package}'],
    ['Astro Lookbooklet', 'VitePress Lookbooklet', '{name}'],
    [astro.homepage, vitepress.homepage, '{homepage}'],
    [astro.version, vitepress.version, '{version}'],
  ] as const,
  /** VitePress's opt-out from its router. */
  classes: ['vp-raw'],
  /** The kit's stylesheet, which Astro has in the <head>. */
  elements: 'link[rel="stylesheet"][href*="lookbooklet"]',
  /**
   * What turns a theme on by default. It's on the panels, and in the <style> for the app's own colors.
   * /stress/ sets its own, the same in both, and a site with one theme needs none.
   */
  themes: {
    panel: {
      astro: { light: 'data-theme="light"', dark: 'data-theme="dark"' },
      vitepress: { light: '', dark: 'class="dark"' },
    },
    rules: {
      astro: { light: 'html[data-theme="light"] ', dark: 'html[data-theme="dark"] ' },
      vitepress: { light: 'html ', dark: 'html[class~="dark"] ' },
    },
  },
};

interface Drawn {
  /** The app, one line for each element and piece of text. */
  app: string[];
  /** What's in the <style> that gives the app its color scheme. */
  rules: string;
}

/** Reads a style guide as it was built, before any script has run. */
async function read(page: Page, name: Name, path: string): Promise<Drawn> {
  const response = await page.request.get(urlOf(name, path));
  expect(response.status(), urlOf(name, path)).toBe(200);
  return page.evaluate(
    ({ html, allowed, name, kit, side, hasOwnThemes }) => {
      const document = new DOMParser().parseFromString(html, 'text/html');
      const apps = document.querySelectorAll('.sg-app');
      if (apps.length !== 1) throw new Error(`${apps.length} apps in ${name}`);
      const own = [...document.querySelectorAll('style')].filter((style) =>
        style.textContent.includes('.sg-app:not(#sg-raise){color-scheme:'),
      );
      if (own.length !== 1) throw new Error(`${own.length} color schemes in ${name}`);

      const neutral = (text: string) =>
        allowed.words.reduce((result, words) => result.replaceAll(words[side]!, words[2]), text);

      const lines: string[] = [];
      const walk = (node: Node, depth: number) => {
        const indent = '  '.repeat(depth);
        if (node instanceof Text) {
          // Only the space at the edges of an element is dropped. Between a word and an element it shows.
          let text = node.data.replace(/\s+/g, ' ');
          if (!node.previousSibling) text = text.trimStart();
          if (!node.nextSibling) text = text.trimEnd();
          if (text.trim()) lines.push(`${indent}${JSON.stringify(neutral(text))}`);
          return;
        }
        if (!(node instanceof Element)) return;
        if (node.matches(allowed.elements)) return;

        const panel = node.getAttribute('data-sg-panel') as 'light' | 'dark' | null;
        const theme = panel && !hasOwnThemes ? allowed.themes.panel[kit][panel] : '';
        const attributes = [...node.attributes]
          .filter((attribute) => !/^data-(?:v|astro-cid)-/.test(attribute.name))
          .flatMap(({ name: key, value }) => {
            if (key !== 'class') return [`${key}=${JSON.stringify(neutral(value))}`];
            const isTheme = (word: string) => theme === `class="${word}"`;
            const classes = value
              .split(/\s+/)
              .filter((word) => word && !allowed.classes.includes(word) && !isTheme(word));
            return classes.length ? [`class="${classes.join(' ')}"`] : [];
          })
          .filter((attribute) => attribute !== theme)
          .sort();
        lines.push(`${indent}<${[node.localName, ...attributes].join(' ')}>`);
        // Text on both sides of a comment is one piece.
        const inside = node.cloneNode(true) as Element;
        for (const child of [...inside.childNodes]) if (child instanceof Comment) child.remove();
        inside.normalize();
        for (const child of inside.childNodes) walk(child, depth + 1);
      };
      walk(apps[0]!, 0);

      const { light, dark } = allowed.themes.rules[kit];
      const rules = own[0]!.textContent.trim();
      return {
        app: lines,
        rules: hasOwnThemes
          ? rules
          : rules.replace(dark, 'html{dark} ').replace(light, 'html{light} '),
      };
    },
    {
      html: await response.text(),
      allowed: ALLOWED,
      name,
      kit: kitOf(name),
      side: sideOf(name),
      hasOwnThemes: path === '/stress/' || name.endsWith('one-theme'),
    } as const,
  );
}

for (const path of ['/style-guide/', '/stress/', '/minimal/', '/props/']) {
  for (const other of OTHERS) {
    test(`${path} has the same HTML in basic and ${other}`, async ({ page }) => {
      const basic = await read(page, 'basic', path);
      const drawn = await read(page, other, path);
      expect(basic.app.length).toBeGreaterThan(80);
      expect(drawn.app).toEqual(basic.app);
      expect(drawn.rules).toBe(basic.rules);
    });
  }
}

test('the style guide of a site with one theme has the same HTML in both kits', async ({
  page,
}) => {
  const [astro, vitepress] = [
    await read(page, ONE_THEME[0], '/style-guide/'),
    await read(page, ONE_THEME[1], '/style-guide/'),
  ];
  expect(astro.app.length).toBeGreaterThan(80);
  expect(vitepress).toEqual(astro);
});

test('/stress/ has the same stylesheet in all', async () => {
  const [basic, copy] = await Promise.all(
    ['basic/src/styles', 'vitepress/public'].map((folder) =>
      readFile(new URL(`../examples/${folder}/stress.css`, import.meta.url), 'utf-8'),
    ),
  );
  expect(copy).toBe(basic);
});

/** What an element with no text of its own only passes on, to a slot or a sample, where it's the site's. */
const TEXT =
  /^(?:-webkit-(?:font-smoothing|tap-highlight-color)|font|line-height|overflow-wrap|tab-size|text-(?:autospace|rendering|size-adjust))/;

/**
 * Each of the kit's elements and pseudo-elements that shows: its place and class, then a line for each
 * computed style. One text for each and not for each style, of which a page has 300,000.
 */
async function look(
  page: Page,
  name: Name,
  path: string,
  theme: 'light' | 'dark',
): Promise<string[]> {
  await page.emulateMedia({ colorScheme: theme });
  await page.goto(urlOf(name, path));
  await expect(page.locator('.sg-app')).toHaveAttribute('data-sg-smooth', '');
  await expect(page.locator('[data-contrast]:not([data-pass])')).toHaveCount(0);
  await expect(page.locator(':is(.sg-hex, .sg-swatch-hex)[hidden]')).toHaveCount(0);
  return page.evaluate(
    async ({ words, side, text: ofText }) => {
      const app = document.querySelector('.sg-app')!;
      await Promise.all(document.getAnimations().map(({ finished }) => finished));

      // From here on without a pause, so that the kit doesn't answer to the changes.
      // What isn't the kit's own, or may differ, would change the size of what's around it.
      const texts = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const text = texts.currentNode as Text;
        for (const known of words) text.data = text.data.replaceAll(known[side]!, known[2]);
        text.data = text.data.replace(/\s+/g, ' ');
      }
      // What a site puts in slots and samples makes way for a box of one size. The kit's badges and hex
      // values stay, in that box.
      const isKit = (element: Element) => element.className.toString().startsWith('sg-');
      const boxOf = (contents: Element[]) => {
        const box = document.createElement('div');
        box.style.cssText =
          'display: block; width: 3rem; height: 2rem; margin: 0; padding: 0; border: 0';
        const all = contents.flatMap((element) => [
          element,
          ...element.querySelectorAll('[class^="sg-"]'),
        ]);
        box.append(
          ...all.filter((element) => {
            const outer = element.parentElement!.closest('[class^="sg-"]');
            return isKit(element) && (!outer || !all.includes(outer));
          }),
        );
        return box;
      };
      const slots =
        '.sg-logo, .sg-actions, .sg-links, .sg-intro, .sg-note, .sg-canvas, .sg-footer-site';
      for (const slot of app.querySelectorAll(`${slots}, .sg-sample:not(:has(> .sg-canvas))`))
        slot.replaceChildren(boxOf([...slot.children]));
      // A plain sample has no box of its own.
      for (const story of app.querySelectorAll('.sg-story:not(:has(> .sg-panels))')) {
        const sample = [...story.children].filter((child) => !child.matches('.sg-title, .sg-note'));
        const box = boxOf(sample);
        for (const child of sample) if (!box.contains(child)) child.remove();
        story.append(box);
      }

      return [app, ...app.querySelectorAll('[class^="sg-"]')].flatMap((element, index) =>
        ['', '::before', '::after'].flatMap((pseudo) => {
          const style = getComputedStyle(element, pseudo || null);
          if (pseudo && style.content === 'none') return [];
          const hasText = pseudo
            ? style.content !== '""'
            : element.matches('input') ||
              [...element.childNodes].some((node) => node instanceof Text && node.data.trim());
          const hasImage = style.backgroundImage !== 'none';
          return [
            `${index} .${element.classList[0]}${pseudo}`,
            ...[...style]
              .filter((property) => !property.startsWith('--'))
              .filter((property) => hasText || !ofText.test(property))
              // A reset gives everything a solid border with no width, and so nothing to see.
              .filter((property) => {
                const side = /^(border-.+)-style$/.exec(property)?.[1];
                return !side || style.getPropertyValue(`${side}-width`) !== '0px';
              })
              // Each build shortens `background: none` in its own way.
              .filter((property) => hasImage || !property.startsWith('background-position'))
              .map((property) => {
                const value = style.getPropertyValue(property).replaceAll(location.origin, '');
                return `${property}: ${value}`;
              }),
          ].join('\n');
        }),
      );
    },
    { words: ALLOWED.words, side: sideOf(name), text: TEXT },
  );
}

/** The styles in `drawn` that the same part in `expected` doesn't have. */
function differences(drawn: string[], expected: string[]): string[] {
  const same = new Set(expected);
  const parts = new Map(expected.map((part) => [part.split('\n', 1)[0], part.split('\n')]));
  return drawn
    .filter((part) => !same.has(part))
    .flatMap((part) => {
      const [name, ...styles] = part.split('\n');
      const others = new Set(parts.get(name));
      return styles.filter((style) => !others.has(style)).map((style) => `${name} { ${style} }`);
    });
}

function expectSameLook(drawn: string[], expected: string[], name: string): void {
  expect(expected.length).toBeGreaterThan(100);
  expect(differences(drawn, expected), name).toEqual([]);
  expect(differences(expected, drawn), `missing in ${name}`).toEqual([]);
  expect(drawn, name).toHaveLength(expected.length);
}

for (const path of ['/style-guide/', '/minimal/', '/props/']) {
  for (const theme of ['light', 'dark'] as const) {
    for (const [name, viewport] of Object.entries({
      'wide window': { width: 1280, height: 800 },
      phone: { width: 375, height: 800 },
    })) {
      test(`the kit's parts on ${path} look the same in all, ${theme} page, on a ${name}`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        const basic = await look(page, 'basic', path, theme);
        for (const other of OTHERS)
          expectSameLook(await look(page, other, path, theme), basic, other);
      });
    }
  }
}

for (const [name, viewport] of Object.entries({
  'wide window': { width: 1280, height: 800 },
  phone: { width: 375, height: 800 },
})) {
  test(`with one theme, the kit's parts look the same in both kits, on a ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    // The site is dark whatever the machine asks for.
    const [astro, vitepress] = [
      await look(page, ONE_THEME[0], '/style-guide/', 'light'),
      await look(page, ONE_THEME[1], '/style-guide/', 'light'),
    ];
    expectSameLook(vitepress, astro, ONE_THEME[1]);
  });
}
