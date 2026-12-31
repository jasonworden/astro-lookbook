// Draws the kit's real components, as a page does. The pages are in fixtures/.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';
import { version } from '../package.json';
import Blank from './fixtures/Blank.astro';
import Colors from './fixtures/Colors.astro';
import Empty from './fixtures/Empty.astro';
import Filled from './fixtures/Filled.astro';
import Layout from './fixtures/Layout.astro';
import OneTheme from './fixtures/OneTheme.astro';
import Samples from './fixtures/Samples.astro';
import Scripts from './fixtures/Scripts.astro';
import type { Theme } from './core/themes';

type Page = Parameters<AstroContainer['renderToString']>[0];

async function draw(page: Page, props = {}): Promise<string> {
  const container = await AstroContainer.create({ resolve: async (path) => path });
  return container.renderToString(page, { props });
}

describe('a sample', () => {
  let html = '';
  const drawn: Theme[] = [];

  beforeAll(async () => {
    html = await draw(Samples, { onDraw: (theme: Theme) => drawn.push(theme) });
  });

  /** What a story draws in its light and its dark panel. */
  const samples = (id: string) => {
    const story = html.split('<section ').find((part) => part.includes(`data-sg-id="${id}"`))!;
    return story
      .split('<div class="sg-sample">')
      .slice(1)
      .map((panel) => panel.slice(0, panel.indexOf('</div>')).replace(/\s+/g, ' ').trim());
  };
  const both = (sample: string) => [sample, sample];

  it('keeps the element around its only expression', () => {
    expect(samples('button')).toEqual(both('<button class="button">Hi</button>'));
  });

  it('keeps the text around its only expression', () => {
    expect(samples('paragraph')).toEqual(both('<p>Hello Hi there</p>'));
  });

  it('can be markup with no expression', () => {
    expect(samples('markup')).toEqual(both('<p>Plain <b>markup</b></p>'));
  });

  it('can be a function, which is given each theme and drawn once for it', () => {
    expect(samples('function')).toEqual([
      '<p id="sample-light">light</p>',
      '<p id="sample-dark">dark</p>',
    ]);
    expect(drawn.toSorted()).toEqual(['dark', 'light']);
  });

  it('can be a component', () => {
    expect(samples('component')).toEqual(
      both('<article class="card"> <h3>Card</h3> Inside </article>'),
    );
  });

  // Both are written once a page, the first time the component is drawn.
  it.each([
    'alone',
    'in markup',
    'beside a component',
    'in a component that draws its slot',
    'from a function',
  ])('keeps the script and stylesheet of a component %s', async (sample) => {
    const page = await draw(Scripts, { sample });

    expect(page.match(/<script[^>]*Scripted\.astro/g)).toHaveLength(1);
    expect(page.match(/<link[^>]*scripted\.css/g)).toHaveLength(1);
    expect(page.match(/class="scripted"/g)?.length).toBeGreaterThanOrEqual(2);
  });
});

describe('a site with one theme', () => {
  it.each([
    ['light', 'dark'],
    ['dark', 'light'],
  ] as const)('that is %s draws everything once, and offers no other', async (theme, other) => {
    const html = await draw(OneTheme, { theme });

    expect(html.match(/data-sg-panel="[^"]*"/g)).toEqual(Array(5).fill(`data-sg-panel="${theme}"`));
    // The page is in it already.
    expect(html).not.toContain('data-theme');
    expect(html).toContain(`<p id="sample-${theme}">${theme}</p>`);
    expect(html).toContain(`data-sg-show="${theme}"`);
    expect(html).toContain(`html .sg-app:not(#sg-raise){color-scheme:${theme}}</style>`);
    expect(html).not.toMatch(/data-sg-samples|sg-panel-label|sg-palette-strip-label/);
    expect(html).not.toMatch(new RegExp(`\\b${other}\\b`, 'i'));
  });

  it('is not what a site with both gets', async () => {
    const html = await draw(OneTheme);

    expect(html.match(/data-sg-panel="light"/g)).toHaveLength(5);
    expect(html.match(/data-sg-panel="dark"/g)).toHaveLength(5);
    expect(html).toContain('data-sg-samples');
    expect(html).not.toContain('data-sg-show');
  });
});

describe('the logo', () => {
  it('goes to the top without an address of its own, for a pointer only', async () => {
    const html = await draw(Filled);

    expect(html).toMatch(
      /<a class="sg-logo sg-logo-link" href="#introduction" tabindex="-1" aria-hidden="true">\s*<b>Logo<\/b>/,
    );
  });

  it('links to its own address, beside the title', async () => {
    const html = await draw(Filled, { logoHref: '/' });

    expect(html).toMatch(
      /<a class="sg-logo sg-logo-link" href="\/" aria-label="Home">\s*<b>Logo<\/b>\s*<\/a>\s*<div class="sg-brand-text" style="--sg-title-length: \d+">/,
    );
  });
});

describe('the slots around the stories', () => {
  const parts = [
    'class="sg-logo sg-logo-link"',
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
    expect(html).toContain('href="#introduction"');
  });

  it.each([
    ['nobody filled', Layout],
    ['hold only spaces and comments', Blank],
  ])('are left out when a layout passes on ones that %s', async (_, page) => {
    const html = await draw(page);

    expect(shown(html)).toEqual([]);
    expect(html).not.toContain('#introduction');
    expect(html).toContain('<h1 class="sg-sr">Forwarded</h1>');
  });
});

it('a style guide with no stories yet is drawn', async () => {
  const html = await draw(Empty);

  expect(html).toContain('<h1 class="sg-sr">Empty</h1>');
  expect(html).not.toContain('data-sg-story');
});

describe('the title', () => {
  it('is part of the button that opens the menu', async () => {
    const html = await draw(Filled);

    expect(html).toMatch(
      /<button class="sg-about-button"[^>]*>\s*<span class="sg-brand-title">Forwarded<\/span>/,
    );
    expect(html).not.toContain('sg-brand-link');
  });

  it.each([
    ['the introduction', Filled, '#introduction'],
    ['the first story, with no introduction', Layout, '#only-story'],
  ])('links to %s when there is no menu', async (_, page, href) => {
    const html = await draw(page, { credit: false });

    expect(html.replace(/\s+/g, ' ')).toContain(
      `<a class="sg-brand-link sg-brand-title" href="${href}"> Forwarded </a>`,
    );
  });
});

describe('the "Back to top" button', () => {
  it('is there unless a site turns it off, and hidden until a script can run it', async () => {
    expect(await draw(Filled)).toMatch(/<button class="sg-top"[^>]* hidden/);
    expect(await draw(Filled, { backToTop: false })).not.toContain('sg-top');
  });
});

describe('the credit', () => {
  it("has this version, how to add it, more style guides and what's new", async () => {
    const html = await draw(Filled);

    expect(html).toContain('<span class="sg-about-name">astro-lookbooklet</span>');
    expect(html).toContain(`<span class="sg-about-version">v${version}</span>`);
    expect(html.match(/class="sg-about-link" href="[^"]*"/g)).toEqual([
      'class="sg-about-link" href="https://lookbooklet.jasonworden.com/docs/astro/"',
      'class="sg-about-link" href="https://lookbooklet.jasonworden.com/examples/"',
      'class="sg-about-link" href="https://github.com/jasonworden/lookbooklet/releases"',
    ]);
    expect(html).toContain('class="sg-credit"');
  });

  it('opens its links in a new tab, and says so', async () => {
    const html = await draw(Filled);
    const links = html.match(/<a class="sg-(about|credit)-link".*?<\/a>/gs) ?? [];

    expect(links).toHaveLength(4);
    for (const link of links) {
      expect(link).toContain('target="_blank" rel="noreferrer noopener"');
      expect(link).toContain('(opens in a new tab)');
    }
  });

  it('is left out, and the footer with it when a site has none, with `credit` off', async () => {
    const filled = await draw(Filled, { credit: false });
    const empty = await draw(Layout, { credit: false });

    for (const html of [filled, empty]) expect(html).not.toMatch(/sg-about|sg-credit/);
    expect(filled).toContain('class="sg-footer-site"');
    expect(empty).not.toContain('sg-footer');
  });
});

describe('a palette and a color table', () => {
  let html = '';
  /** Up to the table with one column. */
  let first = '';
  /** The rows of the first table, with the space at the edges of elements taken out. */
  let rows: string[] = [];

  beforeAll(async () => {
    html = (await draw(Colors)).replace(/>\s+/g, '>').replace(/\s+</g, '<');
    first = html.split('aria-label="The same in both"')[0]!;
    rows = first.split('<div class="sg-palette-row" role="row">').slice(1);
  });

  it('is a table with a column for each theme, under a line on what it measures', () => {
    expect(html).toContain(
      '<div class="sg-palette" role="table" aria-label="Site colors"><div class="sg-palette-row" role="row">',
    );
    expect(html).toMatch(/<p class="sg-palette-intro">Every color is measured against the WCAG/);
    expect(rows[0]).toMatch(
      /^<span role="columnheader"><span class="sg-sr">Color<\/span><\/span><span class="sg-panel sg-palette-cell sg-palette-label sg-theme" role="columnheader" data-sg-panel="light"[^>]*>light<\/span><span class="sg-panel sg-palette-cell sg-palette-label sg-theme" role="columnheader" data-sg-panel="dark"[^>]*>dark<\/span>/,
    );
  });

  it('is every color once, on each theme, in a list for each group', () => {
    const palette = html
      .split('<div class="sg-palette-strips" data-look="chips">')[1]!
      .split('</section>')[0]!;
    const [light, dark] = palette.split(
      /(?=<div class="sg-panel sg-palette-strip sg-theme" data-sg-panel="dark")/,
    );

    // In a story of its own, with no table and nothing measured.
    expect(palette).not.toContain('role="table"');
    expect(palette).not.toContain('data-contrast');
    expect(light).toMatch(
      /^<div class="sg-panel sg-palette-strip sg-theme" data-sg-panel="light"[^>]*><span class="sg-palette-strip-label">light<\/span>/,
    );
    // The second group has no title.
    expect(light!.match(/<div class="sg-palette-run" role="list"/g)).toHaveLength(2);
    expect(light!.match(/class="sg-palette-group-title"/g)).toHaveLength(1);
    expect(light).toContain(
      '<span class="sg-palette-group-title">Brand</span><div class="sg-palette-run" role="list" style="--sg-count:1">' +
        '<span class="sg-palette-block" role="listitem" style="--sg-swatch:var(--pink)"><i></i>' +
        '<span class="sg-palette-block-name">Pink</span>' +
        '<span class="sg-palette-block-hex" data-hex-text="--pink" aria-hidden="true" hidden></span></span>',
    );
    // How many groups there are after the first.
    expect(light).toContain('<div class="sg-palette-runs" style="--sg-rest:1">');
    expect(dark!.match(/class="sg-palette-block"/g)).toHaveLength(5);
  });

  it('has another look, and no values, if asked', () => {
    const tray = html.split('<div class="sg-palette-strips" data-look="tray">')[1]!;
    const palette = tray.split('</section>')[0]!;
    expect(palette.match(/class="sg-palette-block"/g)).toHaveLength(10);
    expect(palette).not.toContain('data-hex-text');
  });

  it('has a row for each group with a title, and one for each color', () => {
    expect(rows).toHaveLength(7);
    expect(rows[1]).toMatch(/^<span class="sg-palette-title" role="rowheader">Brand<\/span>/);
    // The name, then where it's used, then the token.
    expect(rows[2]).toContain(
      '<div class="sg-palette-head" role="rowheader"><span class="sg-palette-name">Pink</span>' +
        '<span class="sg-palette-use">Buttons.</span><code class="sg-palette-token">--pink</code></div>',
    );
    expect(rows[2]!.match(/role="cell"/g)).toHaveLength(2);
  });

  it("has a group's colors, touching, on the line of its title in each theme", () => {
    expect(rows[1]!.match(/role="cell"/g)).toHaveLength(2);
    expect(rows[1]).toContain(
      '<span class="sg-palette-theme" aria-hidden="true">light</span>' +
        '<span class="sg-palette-set" aria-hidden="true"><i style="--sg-swatch:var(--pink)"></i>',
    );
    // The second group has no title, so no row for its colors.
    expect(first.match(/class="sg-palette-set"/g)).toHaveLength(2);
  });

  it('joins a fill with its text to the fill drawn on its ground, over what each measures', () => {
    const style =
      '--sg-swatch:var(--pink);--sg-swatch-on:var(--white);--sg-swatch-ground:var(--card);';
    expect(rows[2]).toContain(
      `<div class="sg-swatch-box" style="${style}">` +
        '<span class="sg-swatch-hex" data-hex-text="--pink" hidden></span>' +
        '<div class="sg-swatch-group"><div class="sg-swatch">' +
        '<span class="sg-swatch-aa" aria-hidden="true">Aa</span></div>' +
        '<div class="sg-swatch" data-as="text" data-ground>' +
        '<span class="sg-swatch-aa" aria-hidden="true">Aa</span></div></div>' +
        '<div class="sg-swatch-checks"><div class="sg-swatch-check"><span class="sg-ratio-what">As a fill</span>' +
        '<button type="button" class="sg-ratio" data-contrast data-short data-fg="--white" data-bg="--pink" data-level="AA" data-min="4.5">–</button>' +
        '<span class="sg-tip" role="tooltip" popover="manual"></span></div>' +
        '<div class="sg-swatch-check"><span class="sg-ratio-what">As text</span>' +
        '<button type="button" class="sg-ratio" data-contrast data-short data-fg="--pink" data-bg="--card" data-level="AA" data-min="4.5">–</button>' +
        '<span class="sg-tip" role="tooltip" popover="manual"></span></div></div></div>',
    );
  });

  it('draws a text color as what it is used for, with what that needs', () => {
    expect(rows[3]).toContain('<span class="sg-swatch-aa" data-big aria-hidden="true">Aa</span>');
    expect(rows[3]).toContain(
      'data-fg="--ink" data-bg="--card" data-level="AA large" data-min="3"',
    );
    // A bare block of it comes first, because thin letters show little of a color.
    expect(rows[3]).toContain(
      '<div class="sg-swatch sg-swatch-chip"></div><div class="sg-swatch" data-as="text" data-ground>',
    );
    // Nothing is measured on the bare block, so there's a gap under it.
    expect(rows[3]).toContain(
      '<div class="sg-swatch-checks"><div class="sg-swatch-check"></div>' +
        '<div class="sg-swatch-check"><span class="sg-ratio-what">As big text</span>',
    );

    expect(rows[4]).toContain('<svg class="sg-swatch-glyph"');
    // Its own ground, not the table's.
    expect(rows[4]).toContain(
      'data-fg="--icon" data-bg="--banner" data-level="Graphics" data-min="3"',
    );

    expect(rows[5]).toContain('<span class="sg-swatch-rule" aria-hidden="true"></span>');
    expect(rows[5]).toContain('data-level="Decorative" data-min="1.5"');
  });

  it('has one column, in the theme that was picked, for colors that are the same in both', () => {
    const one = html.split('aria-label="The same in both" data-one')[1]!.split('</section>')[0]!;
    const lines = one.split('<div class="sg-palette-row" role="row">').slice(1);
    expect(lines).toHaveLength(7);
    expect(lines[0]).toMatch(
      /role="columnheader" data-sg-panel="dark"[^>]*>light and dark<\/span>/,
    );
    expect(lines[0]!.match(/role="columnheader"/g)).toHaveLength(2);
    for (const line of lines.slice(1)) expect(line.match(/role="cell"/g)).toHaveLength(1);
    expect(one).not.toContain('data-sg-panel="light"');
    expect(html).toContain('These colors are the same in light and in dark.');
  });

  it('draws a bare fill with nothing to measure', () => {
    expect(rows[6]).toContain(
      '<div class="sg-swatch-box" style="--sg-swatch:var(--page);--sg-swatch-ground:var(--card);">' +
        '<span class="sg-swatch-hex" data-hex-text="--page" hidden></span>' +
        '<div class="sg-swatch-group"><div class="sg-swatch"></div></div></div>',
    );
    expect(rows[6]).not.toContain('data-contrast');
    expect(rows[6]).not.toContain('sg-swatch-checks');
  });
});
