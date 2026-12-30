/* eslint-disable vue/one-component-per-file -- Each test has its own page. */
// Draws the components to HTML, as a site's build does. The pages are in fixtures/.
import { type Component, createSSRApp, defineAsyncComponent, defineComponent, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { version } from '../package.json';
import Blank from './fixtures/Blank.vue';
import Deep from './fixtures/Deep.vue';
import Filled from './fixtures/Filled.vue';
import Layout from './fixtures/Layout.vue';
import Samples from './fixtures/Samples.vue';
import {
  ColorTable,
  ContrastBadge,
  Group,
  Palette,
  type PaletteGroup,
  Story,
  StyleGuide,
  type Theme,
} from './index';

const address = vi.hoisted(() => ({ default: '/kit.css' as string | undefined }));
vi.mock('./stylesheet', () => address);
afterEach(() => {
  address.default = '/kit.css';
  vi.restoreAllMocks();
});

/** The page's HTML, without the marks that Vue puts in for itself. */
async function draw(page: Component, props = {}): Promise<string> {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const html = await renderToString(createSSRApp(page, props));
  expect(warn.mock.calls).toEqual([]);
  return html.replace(/<!--.*?-->/gs, '');
}

/** A style guide around `content`. */
const guide = (content: () => unknown, props = {}) =>
  defineComponent({
    render: () => h(StyleGuide, { title: 'Guide', ...props }, { default: content }),
  });
const group = (title: string, ...stories: string[]) =>
  h(Group, { title }, () => stories.map((story) => h(Story, { title: story }, () => 'Sample')));

const linked = (html: string) =>
  [...html.matchAll(/<a class="sg-nav-link vp-raw" href="([^"]*)"[^>]*>([^<]*)/g)].map(
    ([, href, title]) => `${title} ${href}`,
  );

describe('the sidebar', () => {
  it('lists groups and stories in order, at any depth', async () => {
    const html = await draw(
      guide(() => [
        h(Deep, { name: 'Deep', depth: 3 }),
        group('Middle', 'Alone'),
        h(Deep, { name: 'Last' }),
      ]),
    );

    expect(linked(html)).toEqual([
      'Deep one #deep-one',
      'Deep two #deep-two',
      'Alone #alone',
      'Last one #last-one',
      'Last two #last-two',
    ]);
    expect(html).toMatch(
      /<p id="sg-nav-middle" class="sg-nav-group"><a class="sg-nav-group-link vp-raw" href="#alone">Middle<\/a><\/p><ul class="sg-nav-list" aria-labelledby="sg-nav-middle">/,
    );
    // The section's name in the toolbar waits for them too.
    expect(html).toContain('data-sg-crumb-title>Deep one</span>');
  });

  it("leaves out what's in a sample", async () => {
    const inner = () => [group('Inner', 'Inner story')];
    const story = (title: string, props = {}) => h(Story, { title, ...props }, inner);
    const page = guide(() =>
      h(Group, { title: 'Outer' }, () => [story('Panels'), story('Plain', { plain: true })]),
    );

    expect(linked(await draw(page))).toEqual(['Panels #panels', 'Plain #plain']);
  });
});

describe('a sample', () => {
  const samples = async (id: string) => {
    const html = await draw(Samples);
    const story = html.split('<section ').find((part) => part.includes(`data-sg-id="${id}"`))!;
    return story
      .split('<div class="sg-sample">')
      .slice(1)
      .map((panel) => panel.slice(0, panel.indexOf('</div>')));
  };

  it('is drawn in both panels', async () => {
    expect(await samples('markup')).toEqual(Array(2).fill('<p>Plain <b>markup</b></p>'));
  });

  it('can know its theme', async () => {
    expect(await samples('with-its-theme')).toEqual([
      '<p id="sample-light">light</p>',
      '<p id="sample-dark">dark</p>',
    ]);
  });

  it('can have widths, a note and an id of its own', async () => {
    const html = await draw(Samples);
    expect(html).toContain(
      '<section data-sg-story="Widths" data-sg-id="own-id" data-sg-width="mobile" class="sg-story" aria-labelledby="own-id">' +
        '<h3 id="own-id" class="sg-title"><a class="sg-title-link vp-raw" href="#own-id">Widths</a></h3>' +
        '<div class="sg-note"><p>A note.</p></div>' +
        '<div class="sg-widths" role="group" aria-label="Widths width" data-sg-widths hidden>',
    );
    expect(await samples('own-id')).toEqual([
      '<div class="sg-canvas">Wide light',
      '<div class="sg-canvas">Wide dark',
    ]);
  });

  it('can be plain, with no panels or widths', async () => {
    const html = await draw(Samples);
    expect(html).toMatch(
      /<section data-sg-story="Plain" data-sg-id="plain" class="sg-story" aria-labelledby="plain"><h3[^>]*>.*?<\/h3><p>/,
    );
    expect(await samples('plain')).toEqual([]);
    expect(html).toContain(
      '<button type="button" class="sg-badge" data-contrast data-fg="--link" data-bg="panel" data-level="AA" data-min="4.5"> – </button>' +
        '<span class="sg-tip" role="tooltip" popover="manual"></span>',
    );
    expect(html).toContain('data-bg="--page" data-level="Graphics" data-min="3"');
    expect(html).toContain(
      '<button class="sg-hex" data-hex="--link" type="button" hidden></button>',
    );
  });
});

describe('themes', () => {
  const panels = (html: string) => html.match(/<div class="sg-panel [^>]*>/g);

  it("are VitePress's own by default", async () => {
    const html = await draw(guide(() => group('One', 'Story')));
    expect(panels(html)).toEqual([
      '<div class="sg-panel sg-theme" data-sg-panel="light">',
      '<div class="sg-panel sg-theme dark" data-sg-panel="dark">',
    ]);
    expect(html).toContain(
      '<style>html .sg-app:not(#sg-raise){color-scheme:light}html[class~="dark"] .sg-app:not(#sg-raise){color-scheme:dark}</style>',
    );
  });

  it("can be the site's", async () => {
    const themes = { light: { 'data-mode': 'day' }, dark: { class: 'night x', 'data-mode': 'n' } };
    expect(panels(await draw(guide(() => group('One', 'Story'), { themes })))).toEqual([
      '<div class="sg-panel sg-theme" data-sg-panel="light" data-mode="day">',
      '<div class="sg-panel sg-theme night x" data-sg-panel="dark" data-mode="n">',
    ]);
  });
});

describe('a site with one theme', () => {
  const groups = [{ title: 'Brand', colors: [{ name: 'Pink', token: '--pink', on: '--white' }] }];
  const page = (props = {}) =>
    guide(
      () =>
        h(Group, { title: 'Stories' }, () => [
          h(
            Story,
            { title: 'Slot' },
            {
              default: ({ theme }: { theme: Theme }) => h('p', { id: `sample-${theme}` }, theme),
            },
          ),
          h(Story, { title: 'Palette', plain: true }, () => h(Palette, { groups })),
          h(Story, { title: 'Color tokens', plain: true }, () => h(ColorTable, { groups })),
        ]),
      props,
    );

  it.each([
    ['light', 'dark'],
    ['dark', 'light'],
  ] as const)('that is %s draws everything once, and offers no other', async (theme, other) => {
    const html = await draw(page({ theme }));

    expect(html.match(/data-sg-panel="[^"]*"/g)).toEqual(Array(5).fill(`data-sg-panel="${theme}"`));
    // The page is in it already.
    expect(html).not.toMatch(/class="sg-panel[^"]* dark/);
    expect(html).toContain(`<p id="sample-${theme}">${theme}</p>`);
    expect(html).toContain(`data-sg-show="${theme}"`);
    expect(html).toContain(`html .sg-app:not(#sg-raise){color-scheme:${theme}}</style>`);
    expect(html).not.toMatch(/data-sg-samples|sg-panel-label|sg-palette-strip-label/);
    expect(html).not.toMatch(new RegExp(`\\b${other}\\b`, 'i'));
  });

  it('is not what a site with both gets', async () => {
    const html = await draw(page());

    expect(html.match(/data-sg-panel="light"/g)).toHaveLength(5);
    expect(html.match(/data-sg-panel="dark"/g)).toHaveLength(5);
    expect(html).toContain('data-sg-samples');
    expect(html).not.toContain('data-sg-show');
  });
});

describe('the slots around the stories', () => {
  const parts = [
    'class="sg-logo sg-logo-link',
    'class="sg-actions"',
    'class="sg-links"',
    'id="introduction"',
    'class="sg-note"',
    'class="sg-footer-site"',
  ];
  const shown = (html: string) => parts.filter((part) => html.includes(part));

  it('are drawn when a layout passes them on filled', async () => {
    const html = await draw(Filled);
    expect(shown(html)).toEqual(parts);
    expect(html.match(/<h1[^>]*>.*?<\/h1>/g)).toEqual(['<h1>Welcome</h1>']);
    expect(linked(html)[0]).toBe('Introduction #introduction');
    expect(html).toContain('data-sg-crumb-title>Introduction</span>');
  });

  it.each([
    ['nobody filled', Layout],
    ['hold only spaces, comments and what is not drawn', Blank],
  ])('are left out when a layout passes on ones that %s', async (_, page) => {
    const html = await draw(page);
    expect(shown(html)).toEqual([]);
    expect(html).not.toContain('#introduction');
    expect(html).toContain('<h1 class="sg-sr">Forwarded</h1>');
  });
});

describe('the logo and the title', () => {
  it('go to the top of the page', async () => {
    expect(await draw(Filled)).toContain(
      '<a class="sg-logo sg-logo-link vp-raw" href="#introduction" tabindex="-1" aria-hidden="true"><b>Logo</b></a>',
    );
    expect(await draw(Layout, { credit: false })).toContain(
      '<a class="sg-brand-link sg-brand-title vp-raw" href="#only-story">Forwarded</a>',
    );
  });

  it("can be the site's own link", async () => {
    expect(await draw(Filled, { logoHref: '/' })).toContain(
      '<a class="sg-logo sg-logo-link" href="/" aria-label="Home"><b>Logo</b></a>',
    );
  });
});

describe('the parts a site can turn off', () => {
  it('are there by default', async () => {
    const html = await draw(Layout);
    expect(html).toContain('<span class="sg-about-name">vitepress-lookbooklet</span>');
    expect(html).toContain(`<span class="sg-about-version">v${version}</span>`);
    expect(html).toContain('<span class="sg-sr">About VitePress Lookbooklet</span>');
    expect(html).toContain('class="sg-credit"');
    expect(html).toMatch(/<button class="sg-top" type="button" data-sg-top hidden>/);
  });

  it('go, and the footer with them when there is nothing else in it', async () => {
    const off = { credit: false, backToTop: false };
    const [filled, empty] = [await draw(Filled, off), await draw(Layout, off)];
    for (const html of [filled, empty]) expect(html).not.toMatch(/sg-about|sg-credit|sg-top/);
    expect(filled).toContain('class="sg-footer-site"');
    expect(empty).not.toContain('sg-footer');
  });
});

describe('attributes that Vue could get wrong', () => {
  it('are as written', async () => {
    const html = await draw(Layout);
    expect(html).toContain('<header id="sg-sidebar" class="sg-sidebar" popover>');
    expect(html).toContain('popovertarget="sg-about"');
    expect(html).toMatch(/<input class="sg-search-input"[^>]* autocapitalize="off"/);
    expect(html).toMatch(/<input class="sg-search-input"[^>]* autocorrect="off" enterkeyhint="go"/);
    expect(html).toMatch(/<input class="sg-search-input"[^>]* spellcheck="false"/);
  });

  it('do not hide the app, whose stylesheet the browser waits for', async () => {
    const html = await draw(Layout);
    expect(html).toContain('<link rel="stylesheet" href="/kit.css"><div class="sg-app sg-theme">');
  });
});

describe('a page that the sidebar could not link to stops the build', () => {
  /** What the build says, and whether Vue passes errors on, as it doesn't in a build of its own accord. */
  async function fail(page: Component): Promise<{ message: string; stops: unknown }> {
    const app = createSSRApp(page);
    const error = await renderToString(app).then(
      () => undefined,
      (reason: Error) => reason,
    );
    return {
      message: error?.message ?? 'nothing',
      stops: app.config.throwUnhandledErrorInProduction,
    };
  }

  const story = (title: string) => h(Story, { title });
  it.each<[string, () => unknown, string]>([
    [
      'a group twice',
      () => [group('Colors'), group('Colors!')],
      'The group "Colors!" makes the id "colors", which is already taken.',
    ],
    [
      'a story twice',
      () => [group('One', 'Card'), group('Two', 'Card')],
      'The story "Card" has the id "card", which is already taken.',
    ],
    [
      "the page's own id",
      () => group('One', 'Main'),
      'The story "Main" has the id "main", which is already taken.',
    ],
    [
      'a story outside a group',
      () => [group('One'), story('Stray')],
      'The story "Stray" is not inside a group.',
    ],
  ])('%s', async (_, content, message) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await fail(guide(content))).toEqual({ message, stops: true });
  });

  it.each([
    ['story', 'The story "Lost" is not inside a StyleGuide.', () => story('Lost')],
    ['group', 'The group "Lost" is not inside a StyleGuide.', () => group('Lost')],
  ])('a %s outside a style guide', async (_, message, render) => {
    expect(await fail(defineComponent({ render }))).toEqual({ message, stops: true });
  });

  it.each([
    ['its group', () => group('Late', 'Late story')],
    ['no group', () => story('Late story')],
  ])('a story in a component that loads asynchronously, with %s', async (_, render) => {
    const Late = defineAsyncComponent(async () => defineComponent({ render }));
    const { message, stops } = await fail(
      guide(() => h(Group, { title: 'One' }, () => [story('First'), h(Late)])),
    );
    expect(message).toMatch(/^The story "Late story" is in a component that loads asynchronously/);
    expect(message).toContain('`onServerPrefetch`');
    expect(stops).toBe(true);
  });

  it('a site without the plugin', async () => {
    address.default = undefined;
    const { message, stops } = await fail(guide(() => group('One')));
    expect(message).toContain("import lookbooklet from 'vitepress-lookbooklet/plugin'");
    expect(stops).toBe(true);
  });
});

it('draws a badge outside a style guide, as astro-lookbooklet does', async () => {
  expect(await draw(ContrastBadge, { fg: '--link' })).toContain('class="sg-badge"');
});

describe('a palette and a color table', () => {
  const groups: PaletteGroup[] = [
    { title: 'Brand', colors: [{ name: 'Pink', token: '--pink', on: '--white', level: 'AA' }] },
    { colors: [{ name: 'Icon', token: '--icon', as: 'text', level: 'Graphics', use: 'Icons.' }] },
  ];
  const foundations = (sample: () => unknown) =>
    guide(() =>
      h(Group, { title: 'Foundations' }, () => h(Story, { title: 'Colors', plain: true }, sample)),
    );
  const table = (props = {}) => foundations(() => h(ColorTable, { groups, ...props }));

  it('is a table with a row for each group title and each color', async () => {
    const html = await draw(table());
    const rows = html.split('<div class="sg-palette-row" role="row">').slice(1);

    expect(html).toContain('<div class="sg-palette" role="table" aria-label="Color tokens">');
    expect(html).toMatch(/<p class="sg-palette-intro"> ?Every color is measured against the WCAG/);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toBe(
      '<span role="columnheader"><span class="sg-sr">Color</span></span>' +
        '<span class="sg-panel sg-palette-cell sg-palette-label sg-theme" role="columnheader" data-sg-panel="light">light</span>' +
        '<span class="sg-panel sg-palette-cell sg-palette-label sg-theme dark" role="columnheader" data-sg-panel="dark">dark</span></div>',
    );
    expect(rows[1]).toMatch(/^<span class="sg-palette-title" role="rowheader">Brand<\/span>/);
    // The name, then where it's used, then the token.
    expect(rows[3]).toContain(
      '<div class="sg-palette-head" role="rowheader"><span class="sg-palette-name">Icon</span>' +
        '<span class="sg-palette-use">Icons.</span><code class="sg-palette-token">--icon</code></div>',
    );
  });

  it("has a group's colors by its title", async () => {
    const html = await draw(table());
    const rows = html.split('<div class="sg-palette-row" role="row">').slice(1);

    expect(html).not.toContain('sg-palette-strips');
    expect(rows[1]).toContain(
      '<span class="sg-palette-theme" aria-hidden="true">light</span>' +
        '<span class="sg-palette-set" aria-hidden="true"><i style="--sg-swatch:var(--pink)"></i></span>',
    );
  });

  it('is every color once, on each theme, in a list for each group', async () => {
    const html = await draw(foundations(() => h(Palette, { groups })));

    expect(html).not.toContain('role="table"');
    expect(html).not.toContain('data-contrast');
    expect(html).toContain(
      '<div class="sg-panel sg-palette-strip sg-theme dark" data-sg-panel="dark">' +
        '<span class="sg-palette-strip-label">dark</span>',
    );
    expect(html.match(/<div class="sg-palette-run" role="list"/g)).toHaveLength(4);
    expect(html.match(/class="sg-palette-block"/g)).toHaveLength(4);
    // The second group has no title.
    expect(html.match(/class="sg-palette-group-title"/g)).toHaveLength(2);
    expect(html).toContain(
      '<span class="sg-palette-group-title">Brand</span><div class="sg-palette-run" role="list" style="--sg-count:1">' +
        '<span class="sg-palette-block" role="listitem" style="--sg-swatch:var(--pink)"><i></i>' +
        '<span class="sg-palette-block-name">Pink</span>' +
        '<span class="sg-palette-block-hex" data-hex-text="--pink" aria-hidden="true" hidden></span></span>',
    );
    expect(html).toContain('<div class="sg-palette-strips" data-look="chips">');
    // How many groups there are after the first.
    expect(html).toContain('<div class="sg-palette-runs" style="--sg-rest:1">');
  });

  it('has another look, and no values, if asked', async () => {
    const html = await draw(foundations(() => h(Palette, { groups, look: 'tray', hex: false })));
    expect(html).toContain('<div class="sg-palette-strips" data-look="tray">');
    expect(html.match(/class="sg-palette-block"/g)).toHaveLength(4);
    expect(html).not.toContain('data-hex-text');
  });

  it('has one column, in the theme that was picked, for colors that are the same in both', async () => {
    const html = await draw(table({ theme: 'dark' }));
    const rows = html.split('<div class="sg-palette-row" role="row">').slice(1);

    expect(html).toContain('role="table" aria-label="Color tokens" data-one="">');
    expect(html).toMatch(/> ?These colors are the same in light and in dark\./);
    expect(rows[0]).toContain(
      '<span class="sg-panel sg-palette-cell sg-palette-label sg-theme dark" role="columnheader" data-sg-panel="dark">light and dark</span>',
    );
    for (const row of rows.slice(1)) expect(row.match(/role="cell"/g)).toHaveLength(1);
    expect(html).not.toContain('data-sg-panel="light"');
  });

  it('draws each check on a sample of its own, in each theme', async () => {
    const html = await draw(table({ label: 'Site colors', ground: '--card' }));
    const style =
      '--sg-swatch:var(--pink);--sg-swatch-on:var(--white);--sg-swatch-ground:var(--card);';

    expect(html).toContain('aria-label="Site colors"');
    expect(
      html.split(
        `<div class="sg-swatch-box" style="${style}">` +
          '<span class="sg-swatch-hex" data-hex-text="--pink" hidden></span>' +
          '<div class="sg-swatch-group"><div class="sg-swatch">' +
          '<span class="sg-swatch-aa" aria-hidden="true">Aa</span></div>' +
          '<div class="sg-swatch" data-as="text" data-ground="">' +
          '<span class="sg-swatch-aa" aria-hidden="true">Aa</span></div></div>' +
          '<div class="sg-swatch-checks"><div class="sg-swatch-check"><span class="sg-ratio-what">As a fill</span>' +
          '<button type="button" class="sg-ratio" data-contrast data-short data-fg="--white" data-bg="--pink" data-level="AA" data-min="4.5"> – </button>' +
          '<span class="sg-tip" role="tooltip" popover="manual"></span></div>' +
          '<div class="sg-swatch-check"><span class="sg-ratio-what">As text</span>' +
          '<button type="button" class="sg-ratio" data-contrast data-short data-fg="--pink" data-bg="--card" data-level="AA" data-min="4.5"> – </button>' +
          '<span class="sg-tip" role="tooltip" popover="manual"></span></div></div></div>',
      ),
    ).toHaveLength(3);
    // Nothing is measured on a bare block, so there's a gap under it.
    expect(html).toContain('<div class="sg-swatch-checks"><div class="sg-swatch-check"></div>');
    // A color that's only drawn has a bare block of it first.
    expect(html).toContain(
      '<div class="sg-swatch sg-swatch-chip"></div><div class="sg-swatch" data-as="text" data-ground="">',
    );
    expect(html).toContain('<svg class="sg-swatch-glyph"');
    expect(html).toContain('data-fg="--icon" data-bg="--card" data-level="Graphics" data-min="3"');
  });

  it.each([
    ['A Palette', Palette],
    ['A ColorTable', ColorTable],
  ])('%s has to be in a style guide, for its themes', async (name, component) => {
    const app = createSSRApp(defineComponent({ render: () => h(component, { groups }) }));
    await expect(renderToString(app)).rejects.toThrow(`${name} is not inside a StyleGuide.`);
  });
});
