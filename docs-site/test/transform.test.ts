// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PAGES, type PageEntry } from '../src/content-sync/manifest';
import { renderPage } from '../src/content-sync/transform';

const root = fileURLToPath(new URL('../..', import.meta.url));
const GITHUB = 'https://github.com/jasonworden/lookbooklet';

function page(slug: string): PageEntry {
  const found = PAGES.find((entry) => entry.slug === slug);
  if (!found) throw new Error(`No page ${slug}`);
  return found;
}

const PART_OF = 'Part of the [astro-lookbooklet docs](../README.md#docs).';

/**
 * The body made from `markdown`, as if it were the text of that page's file. A guide gets the line
 * that each has under its title.
 */
const render = (markdown: string, slug = 'docs/astro/components') => {
  const entry = page(slug);
  const text = entry.source.includes('/docs/')
    ? markdown.replace(/^# .*\n/m, (title) => `${title}\n${PART_OF}\n`)
    : markdown;
  return renderPage(text, entry, root);
};

describe('the text of a page', () => {
  it.each(['docs/astro', 'docs/vitepress'])(
    'takes the three sections of the README for %s, in order',
    (slug) => {
      const entry = page(slug);
      const body = renderPage(readFileSync(join(root, entry.source), 'utf8'), entry, root);
      const headings = body
        .replace(/^(`{3,}).*\n[\s\S]*?^\1$/gm, '')
        .split('\n')
        .filter((line) => line.startsWith('## '));
      expect(headings).toEqual(['## Install', '## A complete page', '## The basics']);
      expect(body.startsWith('## Install\n')).toBe(true);
    },
  );

  it('ignores a heading in a code block', () => {
    const readme = [
      '# Kit',
      '## Install',
      '```md',
      '## The basics',
      '```',
      '## A complete page',
      'A page.',
      '## The basics',
      'Basics.',
      '## Docs',
      'Left out.',
    ].join('\n\n');
    const body = render(readme, 'docs/astro');
    expect(body.match(/## The basics/g)).toHaveLength(2);
    expect(body).toMatch(/Basics\.\n$/);
  });

  it('names the file when a section is gone', () => {
    expect(() => render('# Kit\n\n## Install\n', 'docs/astro')).toThrow(
      'packages/astro/README.md: there is no section "A complete page"',
    );
  });

  it('leaves out the title, and a logo above it', () => {
    expect(render('# Components\n\nText.\n')).toBe('Text.\n');
    expect(render('<img src="https://example.com/a.svg" alt="">\n\n# lookbooklet\n\nText.\n')).toBe(
      'Text.\n',
    );
  });
});

describe('the line that says whose docs a guide is part of', () => {
  const guides = PAGES.filter(({ source }) => source.includes('/docs/'));

  it('is on no page', () => {
    expect(guides).toHaveLength(9);
    for (const entry of PAGES) {
      const body = renderPage(readFileSync(join(root, entry.source), 'utf8'), entry, root);
      expect(body, entry.slug).not.toMatch(/Part of the/);
      expect(body, entry.slug).toMatch(/^\S/);
    }
    // It renders every page, which takes a slow machine more than the usual five seconds.
  }, 30_000);

  it.each([
    ['is gone', 'Text.'],
    ['has other words', 'From the [astro-lookbooklet docs](../README.md#docs).'],
    ['names the other kit', 'Part of the [vitepress-lookbooklet docs](../README.md#docs).'],
    ['goes on', `${PART_OF} It has more.`],
    ['goes on in the next line', `${PART_OF}\nIt has more.`],
    ['comes later', `Text.\n\n${PART_OF}`],
  ])('stops the build when it %s', (_name, text) => {
    expect(() =>
      renderPage(`# Components\n\n${text}\n\nMore.\n`, page('docs/astro/components'), root),
    ).toThrow(`packages/astro/docs/components.md: its first line isn't "${PART_OF}"`);
  });
});

describe('a page made from sections', () => {
  const readme = (install: string, rest = '') =>
    `# Kit\n\n## Install\n\n${install}\n\n## A complete page\n\n## The basics\n\n## Docs\n\n${rest}\n`;

  it('brings the definitions of its links along, from anywhere in the file', () => {
    const rest = '[t]: docs/themes.md\n[short]: docs/limits.md\n[unused]: docs/styling.md';
    const body = render(readme('See [the `themes`][t] and [short].', rest), 'docs/astro');
    expect(body).toContain('[t]: /docs/astro/themes/');
    expect(body).toContain('[short]: /docs/astro/limits/');
    expect(body).not.toContain('[unused]');
  });

  it('brings its footnotes along, with the definitions that they use', () => {
    const rest =
      '[^why]: See [themes][t].\n\n    More.\n\n[t]: docs/themes.md\n\n[^other]: Unused.';
    const body = render(readme('Text.[^why]', rest), 'docs/astro');
    // Apart from what's above it, or it would go on as part of that.
    expect(body).toMatch(/\n\n\[\^why\]: See \[themes\]\[t\]\.\n\n {4}More\.\n\n/);
    expect(body).toMatch(/\n\n\[t\]: \/docs\/astro\/themes\/\n/);
    expect(body).not.toContain('Unused');
  });

  it.each(['See [themes][gone].', 'See [the `themes`][gone].', 'See [gone][].'])(
    'stops the build at a link with no definition: %s',
    (text) => {
      expect(() => render(readme(text), 'docs/astro')).toThrow(
        /^packages\/astro\/README\.md: the link \[.*\]\[.*\] has no definition$/,
      );
    },
  );

  it('leaves brackets that are no link', () => {
    const text = 'See \\[a\\]\\[b\\] and `a[0][1]`.';
    expect(render(readme(text), 'docs/astro')).toContain(text);
  });

  it('stops the build at a heading that has another id on GitHub', () => {
    // "Notes" is `notes-1` on GitHub, where the section that's left out has the first.
    const text = readme('[Notes](#notes-1)\n\n### Notes').replace('# Kit\n', '# Kit\n\n## Notes\n');
    expect(() => render(text, 'docs/astro')).toThrow(
      'packages/astro/README.md: the link #notes-1 leads to a heading whose id is "notes" on the site',
    );
  });
});

it('keeps the indent of code right under the title', () => {
  expect(render('# Title\n\n  \n    code\n')).toBe('    code\n');
});

describe('a link', () => {
  const link = (href: string, slug?: string) =>
    /\]\((.*)\)/.exec(render(`# Title\n\nSee [the \`docs\`](${href}).\n\n## Here\n`, slug))?.[1];

  it.each([
    ['themes.md', '/docs/astro/themes/'],
    ['./themes.md#a-site-with-one-theme', '/docs/astro/themes/#a-site-with-one-theme'],
    [`${GITHUB}/blob/main/packages/astro/docs/themes.md`, '/docs/astro/themes/'],
    [
      `${GITHUB}/blob/main/packages/astro/docs/themes.md#a-site-with-one-theme`,
      '/docs/astro/themes/#a-site-with-one-theme',
    ],
    ['../../vitepress/docs/limits.md#vitepress-limits', '/docs/vitepress/limits/#vitepress-limits'],
    ['../../lookbooklet/README.md#options', '/docs/astro/init/#options'],
    ['#here', '#here'],
  ])('%s leads to the page made from that file', (href, address) => {
    expect(link(href)).toBe(address);
  });

  it.each([
    ['../README.md', '/docs/astro/'],
    ['../README.md#a-complete-page', '/docs/astro/#a-complete-page'],
    // These sections of the README have no page here.
    ['../README.md#docs', '/docs/astro/'],
    [`${GITHUB}/blob/main/packages/vitepress/README.md#contributing`, '/docs/vitepress/'],
  ])('%s leads to the first page of that kit', (href, address) => {
    expect(link(href)).toBe(address);
  });

  it("to the README's part about agents leads to the page about them", () => {
    const init = page('docs/astro/init');
    const body = renderPage(readFileSync(join(root, init.source), 'utf8'), init, root);
    expect(body).toContain('[the skill](/agents/)');
    expect(link(`${GITHUB}#let-an-agent-build-it`)).toBe('/agents/');
  });

  it.each([
    [
      '../../../examples/basic/src/pages/style-guide.astro',
      `${GITHUB}/blob/main/examples/basic/src/pages/style-guide.astro`,
    ],
    ['../../../examples/one-theme', `${GITHUB}/tree/main/examples/one-theme`],
    [`${GITHUB}/tree/main/examples/basic`, `${GITHUB}/tree/main/examples/basic`],
    ['../../../CONTRIBUTING.md#ci', `${GITHUB}/blob/main/CONTRIBUTING.md#ci`],
    ['../../../', `${GITHUB}/tree/main`],
  ])('%s leads to GitHub', (href, address) => {
    expect(link(href)).toBe(address);
  });

  it.each([
    'https://web.dev/baseline',
    `${GITHUB}#readme`,
    `${GITHUB}/blob/main/`,
    `${GITHUB}/tree/main/`,
    `${GITHUB}/tree/main/#readme`,
    'mailto:a@example.com',
    'https://example.com/?a=1&amp;b=2',
    'https://example.com/a\\_b',
  ])('%s stays as it is', (href) => {
    expect(link(href)).toBe(href);
  });

  it.each([
    'gone.md',
    // A Mac finds these two, and GitHub doesn't.
    'Themes.md',
    '../../../Examples/basic',
    '../../../../outside.md',
    '/docs/astro/themes/',
    `${GITHUB}/blob/main/packages/astro/docs/gone.md`,
    `${GITHUB}/tree/main/examples/gone`,
  ])("to a file that doesn't exist stops the build: %s", (href) => {
    expect(() => link(href)).toThrow(
      `packages/astro/docs/components.md: the link ${href} leads to no file`,
    );
  });

  it.each(['themes.md#gone', '../README.md#gone', '#gone'])(
    "to an anchor that doesn't exist stops the build: %s",
    (href) => {
      expect(() => link(href)).toThrow(
        `packages/astro/docs/components.md: the link ${href} leads to no heading`,
      );
    },
  );

  it('leads to a heading with HTML in it', () => {
    const body = render('# Title\n\n[Keys](#press-k)\n\n## Press <kbd>K</kbd>\n');
    expect(body).toContain('[Keys](#press-k)');
  });

  it('in an HTML comment is left alone', () => {
    const text = '<!-- <a href="gone.md"> -->\n\nText <!-- <img src="gone.png"> --> here.\n';
    expect(render(`# Title\n\n${text}`)).toBe(text);
  });

  it('in code is left alone', () => {
    const code = '```md\n[a](gone.md)\n```\n\n`[a](gone.md)`\n';
    expect(render(`# Title\n\n${code}`)).toBe(code);
  });

  it.each([
    [
      'a script',
      "<script>\n  const src = 'gone.js';\n  const a = '<a href=\"gone.md\">';\n</script>\n",
    ],
    ['a style', "<style>\n  a[href='gone.md'] {\n  }\n</style>\n"],
    ['the text of a <pre>', "<pre>\nsrc = 'gone.js'\n</pre>\n"],
    ["another attribute's value", `<p title="href='gone.md'">Text</p>\n`],
    ['an empty address', '<a href="">This page</a>\n'],
  ])('is left alone in %s', (_name, text) => {
    expect(render(`# Title\n\n${text}`)).toBe(text);
  });

  it('is changed in a tag that has other attributes, lines and quotes', () => {
    const tag = (href: string) =>
      `<div>\n<a title="a > b"\n  class='x' HREF = '${href}'>Themes</a>\n</div>\n`;
    expect(render(`# Title\n\n${tag('themes.md')}`)).toBe(tag('/docs/astro/themes/'));
  });

  it('is changed in HTML, a definition and a picture too', () => {
    const body = render(
      [
        '# Title',
        '<a href="themes.md">Themes</a>',
        '[Themes][t]',
        '![Logo](../../../logo/mark.svg)',
        '[t]: themes.md',
      ].join('\n\n'),
    );
    expect(body).toContain('<a href="/docs/astro/themes/">');
    expect(body).toContain(`![Logo](${GITHUB}/raw/main/logo/mark.svg)`);
    expect(body).toContain('[t]: /docs/astro/themes/');
  });

  it('is changed for each picture in a srcset', () => {
    const tag = (one: string, other: string) =>
      `<source srcset="${one} 1x, https://example.com/a,b.svg 2x,${other}">\n`;
    expect(render(`# Title\n\n${tag('../../../logo/mark.svg', '../../../logo/lockup.svg')}`)).toBe(
      tag(`${GITHUB}/raw/main/logo/mark.svg`, `${GITHUB}/raw/main/logo/lockup.svg`),
    );
    expect(() => render('# Title\n\n<source srcset="gone.png, ../README.md 2x">\n')).toThrow(
      'packages/astro/docs/components.md: the link gone.png leads to no file',
    );
  });
});
