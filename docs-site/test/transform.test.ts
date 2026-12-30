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

/** The body made from `markdown`, as if it were the text of that page's file. */
const render = (markdown: string, slug = 'docs/astro/components') =>
  renderPage(markdown, page(slug), root);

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
    ['../../lookbooklet/README.md#options', '/docs/init/#options'],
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

  it.each([
    [
      '../../../examples/basic/src/pages/style-guide.astro',
      `${GITHUB}/blob/main/examples/basic/src/pages/style-guide.astro`,
    ],
    ['../../../examples/one-theme', `${GITHUB}/tree/main/examples/one-theme`],
    [`${GITHUB}/tree/main/examples/basic`, `${GITHUB}/tree/main/examples/basic`],
    ['../../../CONTRIBUTING.md#ci', `${GITHUB}/blob/main/CONTRIBUTING.md#ci`],
  ])('%s leads to GitHub', (href, address) => {
    expect(link(href)).toBe(address);
  });

  it.each(['https://web.dev/baseline', `${GITHUB}#readme`, 'mailto:a@example.com'])(
    '%s stays as it is',
    (href) => {
      expect(link(href)).toBe(href);
    },
  );

  it.each([
    'gone.md',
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

  it('in code is left alone', () => {
    const code = '```md\n[a](gone.md)\n```\n\n`[a](gone.md)`\n';
    expect(render(`# Title\n\n${code}`)).toBe(code);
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
});
