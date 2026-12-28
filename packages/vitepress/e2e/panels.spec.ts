// What the plugin's CSS means, in a real browser: each panel looks as a page of its theme does, on a
// page of either theme, and nothing outside the panels changes.
import { expect, test, type Page } from '@playwright/test';
import { forPanels } from '../src/plugin/panels.js';

type Theme = 'light' | 'dark';
const THEMES: Theme[] = ['light', 'dark'];

/** Something with a class or an attribute of each kind that the selectors below name. */
const content = `
  <div class="a">
    <p class="x">One</p>
    <p class="x y dark">Two</p>
    <div class="dark"><p class="x">Three</p></div>
    <div class="darker"><p class="x light">Four</p></div>
    <div data-theme="light"><p class="x">Five</p></div>
  </div>`;

/** VitePress's `<html>` in a theme, plus the attribute that some sites add. */
const attributes = (theme: Theme) =>
  `${theme === 'dark' ? 'class="dark"' : ''} data-theme="${theme}"`;

const page = (theme: Theme, css: string, body: string) => `
  <!doctype html>
  <html ${attributes(theme)}>
    <head><style>${css}</style></head>
    <body><div id="app"><div class="layout">${body}</div></div></body>
  </html>`;

const sitePage = (theme: Theme, css: string) =>
  page(theme, css, `<div data-test="site">${content}</div>`);

type PanelAttributes = (theme: Theme) => string;
/** The kit's default. A site with other attributes gives the kit its own. */
const withClass: PanelAttributes = (theme) => (theme === 'dark' ? 'class="dark"' : '');

const styleGuide = (theme: Theme, css: string, panel = withClass) =>
  page(
    theme,
    css,
    `<div data-test="site">${content}</div>
     ${THEMES.map((own) => `<div data-test="${own}" data-sg-panel="${own}" ${panel(own)}>${content}</div>`).join('')}`,
  );

/** What the CSS sets on everything in one part of the page. None of it is inherited but the token. */
const looks = (browser: Page, part: string) =>
  browser.locator(`[data-test="${part}"] *`).evaluateAll((elements) =>
    elements.map((element) => {
      const style = getComputedStyle(element);
      return [
        style.order,
        style.zIndex,
        style.getPropertyValue('--token'),
        getComputedStyle(element, '::before').order,
      ].join(' ');
    }),
  );

/** Compares a style guide with the site's own pages, whose CSS is as written, in one file or more. */
async function checkPanels(
  browser: Page,
  files: string | string[],
  panel?: PanelAttributes,
): Promise<void> {
  const css = [files].flat().join('\n');
  // One file at a time, as the plugin sees them.
  const changed = [files]
    .flat()
    .map((file) => forPanels(file) ?? file)
    .join('\n');
  const expected = {} as Record<Theme, string[]>;
  for (const theme of THEMES) {
    await browser.setContent(sitePage(theme, css));
    expected[theme] = await looks(browser, 'site');
  }
  // So that a selector that matches nothing doesn't pass.
  expect(expected.light, `${css} looks different in each theme`).not.toEqual(expected.dark);

  for (const theme of THEMES) {
    await browser.setContent(styleGuide(theme, changed, panel));
    expect(await looks(browser, 'site'), `${css} outside, on a ${theme} page`).toEqual(
      expected[theme],
    );
    for (const own of THEMES) {
      expect(await looks(browser, own), `${css} in ${own}, on a ${theme} page`).toEqual(
        expected[own],
      );
    }
  }
}

/** Each is tried alone, and has to match something in one theme and not in the other. */
const SELECTORS = [
  '.dark .x',
  '.dark > body .x',
  '.dark body .x',
  '.dark .layout .a > .x',
  '.dark div',
  'html.dark .x',
  ':root.dark .x',
  ':root.dark body .x',
  ':is(.dark) .x',
  ':where(.dark) .x',
  ':is(.dark .x)',
  ':is(.dark, .none) .a .x',
  ":is(html[data-theme='dark']) .x",
  "[data-theme='dark'] .x",
  '[data-theme=dark] .a .x',
  ':root[data-theme="dark"] .x',
  ":root:not([data-theme='light']) .x",
  ':root:not(.dark) .x',
  'html:not(.dark) .x',
  'html:not(.dark) .x.dark',
  ':root:not(.dark) body .x',
  "html:not([data-theme='dark']) .x",
  ":root[data-theme='light'] .x",
  "[data-theme='light'] .x",
  // As Tailwind writes its dark variants.
  '.x:is(.dark *)',
  '.x:where(.dark, .dark *)',
  '.x:not(.dark *)',
  '.dark .x + .x',
  '.dark .a .x:not(.y)',
];

for (const selector of SELECTORS) {
  test(`${selector} follows the panel`, async ({ page: browser }) => {
    await checkPanels(browser, `${selector} { order: 1; }`);
  });
}

test('a pseudo-element follows the panel', async ({ page: browser }) => {
  await checkPanels(browser, `.x::before { content: ''; } .dark .x::before { order: 1; }`);
});

// Where both the selector as written and the one that comes out match, the later rule wins only if
// neither is more specific.
for (const selector of SELECTORS) {
  test(`${selector} stays as specific`, async ({ page: browser }) => {
    const written = `${selector} { order: 1; z-index: 1; }`;
    const changed = `${selector} { order: 2; z-index: 2; }`;
    let compared = 0;
    for (const theme of THEMES) {
      await browser.setContent(styleGuide(theme, written));
      const parts = ['site', ...THEMES];
      const all = async () => (await Promise.all(parts.map((part) => looks(browser, part)))).flat();
      const matchedAsWritten = (await all()).map((look) => look.startsWith('1'));
      await browser.setContent(styleGuide(theme, forPanels(changed)!));
      const matchedAsChanged = (await all()).map((look) => look.startsWith('2'));
      await browser.setContent(styleGuide(theme, written + forPanels(changed)));
      const changedLast = await all();
      await browser.setContent(styleGuide(theme, forPanels(changed) + written));
      const writtenLast = await all();
      matchedAsWritten.forEach((matched, i) => {
        if (!matched || !matchedAsChanged[i]) return;
        compared++;
        expect(changedLast[i]).toMatch(/^2/);
        expect(writtenLast[i]).toMatch(/^1/);
      });
    }
    expect(compared).toBeGreaterThan(0);
  });
}

/** Whole stylesheets, where order, layers and specificity decide what wins. */
const STYLESHEETS: Record<string, string | string[]> = {
  'the order of rules': `
    .dark .x { order: 1; } .a .x { order: 2; } .dark .x { z-index: 1; } .a .x.y { z-index: 2; }`,
  'one dark selector in a list': '.y, .dark .x { order: 1; }',
  'tokens on :root and .dark': ':root { --token: 1; } .dark { --token: 2; }',
  'tokens on html, which a class beats in any order': '.dark { --token: 2; } html { --token: 1; }',
  'tokens on html.dark': ':root { --token: 1; } html.dark { --token: 2; }',
  'tokens on :root:not(.dark)': ':root { --token: 1; } :root:not(.dark) { --token: 2; }',
  'tokens on :root[data-theme]': `
    :root[data-theme='light'] { --token: 1; } :root[data-theme='dark'] { --token: 2; }`,
  'tokens that use one another': `
    :root { --token: a var(--b); --b: 1; } .dark { --b: 2; }`,
  'tokens in layers': `
    @layer one, two;
    @layer two { :root { --token: 1; } } @layer one { .dark { --token: 9; } }
    .dark { --token: 2; }`,
  'a token only .dark sets': '.dark { --glow: 1; } .x { order: var(--glow, 2); }',
  'a token only html.dark sets': 'html.dark { --glow: 1; } .x { order: var(--glow, 2); }',
  'a token only light sets': ':root:not(.dark) { --glow: 1; } .x { order: var(--glow, 2); }',
  'a token only .dark sets, after one on :root': `
    :root { --glow: 3; } .dark { --glow: 1; } .x { order: var(--glow, 2); }`,
  'a token only .dark sets, with one on :root in an earlier file': [
    ':root { --glow: 3; }',
    '.dark { --glow: 1; } .x { order: var(--glow, 2); }',
  ],
  'a token only .dark sets, with one on html in a later file': [
    '.dark { --glow: 1; } .x { order: var(--glow, 2); }',
    'html { --glow: 3; }',
  ],
  'a token only .dark sets, with one on :root in a media query': `
    @media (max-width: 1px) { :root { --glow: 3; } } .dark { --glow: 1; }
    .x { order: var(--glow, 2); }`,
  // Whatever the site sets wins over the reset, at any specificity and in any layer.
  'a token only .dark sets, after one with no specificity in another file': [
    ':where(html) { --token: 1; }',
    '.dark { --token: 2; }',
  ],
  'a token only light sets, after one with no specificity in another file': [
    ':where(.dark) { --token: 2; }',
    ':root:not(.dark) { --token: 1; }',
  ],
  'a token only .dark sets, after a layered one in another file': [
    '@layer base { :root { --token: 1; } }',
    '.dark { --token: 2; }',
  ],
  'a token only .dark sets, before a layered one in another file': [
    '.dark { --token: 2; }',
    '@layer base { :root { --token: 1; } }',
  ],
  'a token that .dark sets in a later layer': `
    @layer theme { :root { --token: 1; } } @layer base { .dark { --token: 2; } }`,
  'a token that .dark sets in a later layer in another file': [
    '@layer theme { :root { --token: 1; } }',
    '@layer base { .dark { --token: 2; } }',
  ],
  "a site's own order of layers, in another file": [
    '@layer late, early; @layer early { .dark { --token: 2; } .dark .x { order: 2; } }',
    '@layer late { :root { --token: 1; } .x { order: 1; } } @layer early { .y { --glow: 1; } }',
  ],
  'a token only .dark sets, in a media query': [
    '@layer base { :root { --token: 1; } }',
    `@media (min-width: 1px) { .dark { --token: 2; --glow: 1; } }
     @media (max-width: 1px) { .dark { --token: 3; } } .x { order: var(--glow, 2); }`,
  ],
  'a token only .dark sets, in a layer': [
    '@layer base { :where(html) { --token: 1; } }',
    '@layer theme { .dark { --token: 2; --glow: 1; } } .x { order: var(--glow, 2); }',
  ],
  "nesting that can't be written out": `
    .dark .a { order: 1; &p { z-index: 1; } .y { z-index: 2; } }`,
  'native nesting': `
    :root { --token: 1; &.dark { --token: 2; } }
    .x { order: 1; .dark & { order: 2; } z-index: 1; }
    .dark { .x.y { z-index: 3; } @media (min-width: 1px) { .darker & , .darker .x { z-index: 4; } } }`,
};

for (const [name, css] of Object.entries(STYLESHEETS)) {
  test(name, async ({ page: browser }) => {
    await checkPanels(browser, css);
  });
}

test('panels that have data-theme instead of the class', async ({ page: browser }) => {
  await checkPanels(
    browser,
    `:root, [data-theme='light'] { --token: 1; } [data-theme='dark'] { --token: 2; }
     [data-theme='dark'] .x { order: 2; }`,
    (theme) => `data-theme="${theme}"`,
  );
});
