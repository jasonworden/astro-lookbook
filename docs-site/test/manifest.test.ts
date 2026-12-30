// @vitest-environment node
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { docsFrom, FIRST_PAGE, PAGES, sidebar, twin } from '../src/content-sync/manifest';

const root = fileURLToPath(new URL('../..', import.meta.url));

describe('PAGES', () => {
  it('has every guide of every package', () => {
    const guides = readdirSync(join(root, 'packages')).flatMap((name) => {
      const folder = join(root, 'packages', name, 'docs');
      if (!existsSync(folder)) return [];
      return readdirSync(folder).map((file) => `packages/${name}/docs/${file}`);
    });
    expect(guides.length).toBeGreaterThan(0);
    const sources = PAGES.map(({ source }) => source);
    expect(guides.filter((guide) => !sources.includes(guide))).toEqual([]);
  });

  it('has each address once, and each source once in the docs of a kit, all under docs/', () => {
    for (const values of [
      PAGES.map(({ slug }) => slug),
      PAGES.map(({ kit, source }) => `${kit} ${source}`),
    ]) {
      expect(new Set(values).size).toBe(values.length);
    }
    // The sync deletes what it doesn't know in that folder, and writes nowhere else.
    expect(PAGES.filter(({ slug }) => !slug.startsWith('docs/'))).toEqual([]);
  });

  it('describes each page in one sentence of its own', () => {
    for (const { slug, description } of PAGES) {
      expect(description, slug).toMatch(/^[A-Z][^\n]{40,158}\.$/);
      expect(description, slug).not.toMatch(/[.!?] /);
    }
    expect(new Set(PAGES.map(({ description }) => description)).size).toBe(PAGES.length);
  });

  it('gives no two pages the same title in the browser', () => {
    const titles = PAGES.map(({ title, browserTitle }) => browserTitle ?? title);
    expect(new Set(titles).size).toBe(titles.length);
    expect(PAGES.find(({ slug }) => slug === 'docs/astro')).toMatchObject({
      title: 'Getting started',
      browserTitle: 'Getting started with Astro',
    });
  });
});

describe('twin', () => {
  it.each([
    ['docs/astro/themes', 'vitepress', '/docs/vitepress/themes/'],
    ['docs/vitepress/themes', 'astro', '/docs/astro/themes/'],
    ['docs/astro', 'vitepress', '/docs/vitepress/'],
    ['docs/astro/init', 'vitepress', '/docs/vitepress/init/'],
    ['docs/vitepress/limits', 'vitepress', '/docs/vitepress/limits/'],
  ] as const)('of %s for %s is the same page there', (slug, kit, address) => {
    expect(twin(slug, kit)).toBe(address);
  });

  it.each([
    ['docs/astro/starlight', 'vitepress'],
    ['docs/astro/migrating', 'vitepress'],
    ['agents', 'astro'],
  ] as const)('of %s for %s, which has none, is the first page', (slug, kit) => {
    expect(twin(slug, kit)).toBe(FIRST_PAGE[kit]);
  });
});

describe('docsFrom', () => {
  it.each([
    ['/docs/vitepress/', '/docs/vitepress/'],
    ['/docs/vitepress/themes/', '/docs/vitepress/'],
    ['/docs/astro/starlight/', '/docs/astro/'],
    ['/docs/vitepress/init/', '/docs/vitepress/'],
    ['/', '/docs/astro/'],
  ])('from %s leads to %s', (pathname, address) => {
    expect(docsFrom(pathname)).toBe(address);
  });
});

describe('sidebar', () => {
  const labels = (kit: 'astro' | 'vitepress') =>
    sidebar(kit).map(({ label, items }) => [label, items.map((item) => item.label)]);

  it('lists the Astro docs', () => {
    expect(labels('astro')).toEqual([
      ['Start', ['Getting started', 'The command', 'Let an agent write it', 'On a Starlight site']],
      ['Guides', ['What goes on the page', 'Themes', 'Colors, fonts and CSS', 'Known limits']],
      ['More', ['Moving from astro-lookbook', 'For theme authors', 'Examples', 'Style guide']],
    ]);
  });

  it('lists the VitePress docs', () => {
    expect(labels('vitepress')).toEqual([
      ['Start', ['Getting started', 'The command', 'Let an agent write it']],
      ['Guides', ['What goes on the page', 'Themes', 'Colors, fonts and CSS', 'Known limits']],
      ['More', ['For theme authors', 'Examples', 'Style guide']],
    ]);
  });
});
