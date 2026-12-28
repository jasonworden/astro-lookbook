// The two packages draw the same thing. Both examples have the same three style guides, so their HTML and
// the look of the kit's parts have to be the same. A difference belongs in a package or an example, and
// not in ALLOWED.
import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';

type Name = 'basic' | 'vitepress';
const NAMES: Name[] = ['basic', 'vitepress'];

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
  /** Names, tagline, links and version. The longest first, because one can hold another. */
  words: [
    ['Style guides for Astro sites', 'Style guides for VitePress sites', '{tagline}'],
    ['Astro Lookbook', 'VitePress Lookbooklet', '{name}'],
    [astro.homepage, vitepress.homepage, '{homepage}'],
    [astro.version, vitepress.version, '{version}'],
  ] as const,
  /** VitePress's opt-out from its router. */
  classes: ['vp-raw'],
  /** The kit's stylesheet, which Astro has in the <head>. */
  elements: 'link[rel="stylesheet"][href*="lookbooklet"]',
  /**
   * What turns a theme on by default. It's on the panels, and in the <style> for the app's own colors.
   * /stress/ sets its own, the same in both.
   */
  themes: {
    panel: {
      basic: { light: 'data-theme="light"', dark: 'data-theme="dark"' },
      vitepress: { light: '', dark: 'class="dark"' },
    },
    rules: {
      basic: { light: 'html[data-theme="light"] ', dark: 'html[data-theme="dark"] ' },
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
    ({ html, allowed, name, hasOwnThemes }) => {
      const document = new DOMParser().parseFromString(html, 'text/html');
      const apps = document.querySelectorAll('.sg-app');
      if (apps.length !== 1) throw new Error(`${apps.length} apps in ${name}`);
      const own = [...document.querySelectorAll('style')].filter((style) =>
        style.textContent.includes('.sg-app:not(#sg-raise){color-scheme:'),
      );
      if (own.length !== 1) throw new Error(`${own.length} color schemes in ${name}`);

      const side = name === 'basic' ? 0 : 1;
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
        const theme = panel && !hasOwnThemes ? allowed.themes.panel[name][panel] : '';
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

      const { light, dark } = allowed.themes.rules[name];
      const rules = own[0]!.textContent.trim();
      return {
        app: lines,
        rules: hasOwnThemes
          ? rules
          : rules.replace(dark, 'html{dark} ').replace(light, 'html{light} '),
      };
    },
    { html: await response.text(), allowed: ALLOWED, name, hasOwnThemes: path === '/stress/' },
  );
}

for (const path of ['/style-guide/', '/stress/', '/minimal/']) {
  test(`${path} has the same HTML in both`, async ({ page }) => {
    const drawn = {
      basic: await read(page, 'basic', path),
      vitepress: await read(page, 'vitepress', path),
    };
    expect(drawn.basic.app.length).toBeGreaterThan(80);
    expect(drawn.vitepress.app).toEqual(drawn.basic.app);
    expect(drawn.vitepress.rules).toBe(drawn.basic.rules);
  });
}

test('/stress/ has the same stylesheet in both', async () => {
  const [basic, copy] = await Promise.all(
    ['basic/src/styles', 'vitepress/public'].map((folder) =>
      readFile(new URL(`../examples/${folder}/stress.css`, import.meta.url), 'utf-8'),
    ),
  );
  expect(copy).toBe(basic);
});

/** What an element with no text of its own only passes on, to a slot or a sample, where it's the site's. */
const TEXT =
  /^(?:-webkit-font-smoothing|font|line-height|overflow-wrap|text-(?:rendering|size-adjust))/;

/** Each computed style of each of the kit's elements and pseudo-elements that shows. */
async function look(page: Page, name: Name, theme: 'light' | 'dark'): Promise<string[]> {
  await page.emulateMedia({ colorScheme: theme });
  await page.goto(urlOf(name, '/minimal/'));
  await expect(page.locator('.sg-app')).toHaveAttribute('data-sg-smooth', '');
  return page.evaluate(
    async ({ words, side, text: ofText }) => {
      const app = document.querySelector('.sg-app')!;
      // What isn't the kit's own, or may differ, would change the size of what's around it.
      const texts = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const text = texts.currentNode as Text;
        for (const known of words) text.data = text.data.replaceAll(known[side]!, known[2]);
        text.data = text.data.replace(/\s+/g, ' ');
      }
      for (const box of app.querySelectorAll('.sg-sample, .sg-actions')) {
        const block = document.createElement('div');
        block.style.cssText = 'all: initial; display: block; width: 3rem; height: 2rem';
        box.replaceChildren(block);
      }
      await Promise.all(document.getAnimations().map(({ finished }) => finished));

      return [app, ...app.querySelectorAll('[class^="sg-"]')].flatMap((element, index) =>
        ['', '::before', '::after'].flatMap((pseudo) => {
          const style = getComputedStyle(element, pseudo || null);
          if (pseudo && style.content === 'none') return [];
          const hasText = pseudo
            ? style.content !== '""'
            : element.matches('input') ||
              [...element.childNodes].some((node) => node instanceof Text && node.data.trim());
          const hasImage = style.backgroundImage !== 'none';
          return (
            [...style]
              .filter((property) => !property.startsWith('--'))
              .filter((property) => hasText || !ofText.test(property))
              // Each build shortens `background: none` in its own way.
              .filter((property) => hasImage || !property.startsWith('background-position'))
              .map((property) => {
                const value = style.getPropertyValue(property).replaceAll(location.origin, '');
                return `${index} .${element.classList[0]}${pseudo} { ${property}: ${value} }`;
              })
          );
        }),
      );
    },
    { words: ALLOWED.words, side: NAMES.indexOf(name), text: TEXT },
  );
}

for (const theme of ['light', 'dark'] as const) {
  for (const [name, viewport] of Object.entries({
    'wide window': { width: 1280, height: 800 },
    phone: { width: 375, height: 800 },
  })) {
    test(`the kit's parts look the same in both, ${theme} page, on a ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const basic = await look(page, 'basic', theme);
      const vitepress = await look(page, 'vitepress', theme);
      expect(basic.length).toBeGreaterThan(10_000);
      const expected = new Set(basic);
      expect(vitepress.filter((style) => !expected.has(style))).toEqual([]);
      expect(vitepress).toHaveLength(basic.length);
    });
  }
}
