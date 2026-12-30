// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { DEMOS } from '../../scripts/demos.mjs';
import { SITE } from '../../src/site';
import { distFiles, fileOf, htmlFiles, isBuilt, parseBuilt, readBuilt } from './dist';

/** The examples' pages that are only for the browser tests. */
const LEFT_OUT = ['stress', 'minimal', 'props', 'nested', 'test'];

it('has the four demo sites', () => {
  expect(DEMOS.map(({ name }) => name)).toEqual(['astro', 'starlight', 'vitepress', 'one-theme']);
});

describe.each(DEMOS)('the $name demo', ({ name }) => {
  const folder = `examples/${name}/`;
  const files = distFiles.filter((file) => file.startsWith(folder));
  const pages = htmlFiles.filter((file) => file.startsWith(folder));

  it('has a home page and a style guide', () => {
    expect(pages).toContain(`${folder}index.html`);
    expect(pages).toContain(`${folder}style-guide/index.html`);
  });

  it('is left out of search engines and the sitemap', () => {
    for (const page of pages) {
      const robots = parseBuilt(page).querySelector('head > meta[name="robots"]');
      expect(robots?.getAttribute('content'), page).toBe('noindex');
    }
    expect(readBuilt('sitemap-0.xml')).not.toContain(`/${folder}`);
  });

  it('has no link or file that leads out of it, or nowhere', () => {
    const wrong = pages.flatMap((page) => {
      const address = new URL(page.replace(/index\.html$/, ''), SITE);
      return [...parseBuilt(page).querySelectorAll('[href], [src]')].flatMap((element) => {
        const href = element.getAttribute('href') ?? element.getAttribute('src') ?? '';
        const { origin, pathname } = new URL(href, address);
        const isFine =
          origin !== SITE || (pathname.startsWith(`/${folder}`) && isBuilt(fileOf(pathname)));
        return isFine ? [] : [`${page}: ${href}`];
      });
    });
    expect(wrong).toEqual([]);
  });

  it('has no trace of the pages that are only for tests', () => {
    const isLeftOut = new RegExp(`/(?:${LEFT_OUT.join('|')})(?:[/._]|$)`);
    expect(files.filter((file) => isLeftOut.test(file))).toEqual([]);
  });
});

it("lists only the pages that are there in VitePress's own list", () => {
  expect(Object.keys(JSON.parse(readBuilt('examples/vitepress/hashmap.json'))).sort()).toEqual([
    'faq_index.md',
    'index.md',
    'shop_index.md',
    'style-guide_index.md',
  ]);
});
