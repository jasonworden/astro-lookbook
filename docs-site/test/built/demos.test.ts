// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { DEMOS } from '../../scripts/demos.mjs';
import { FIRST_PAGE } from '../../src/content-sync/manifest';
import { SITE } from '../../src/site';
import { fileOf, htmlFiles, isBuilt, parseBuilt, readBuilt } from './dist';

/** Where the links in the kit's own menu lead on this site, each in a new tab: the first page of its docs,
 * which site-links.test.ts holds it to, and the examples. */
const KIT_LINKS = [...Object.values(FIRST_PAGE), '/examples/'].map((page) => SITE + page);

/** All that each demo has. An example's other pages are only for the browser tests. */
const PAGES: Record<string, string[]> = {
  astro: ['faq/index.html', 'index.html', 'shop/index.html', 'style-guide/index.html'],
  starlight: [
    '404.html',
    'applying/index.html',
    'index.html',
    'sos/index.html',
    'style-guide/index.html',
  ],
  vitepress: [
    '404.html',
    'faq/index.html',
    'index.html',
    'shop/index.html',
    'style-guide/index.html',
  ],
  'one-theme': ['index.html', 'style-guide/index.html'],
};

it('has the four demo sites', () => {
  expect(DEMOS.map(({ name }) => name)).toEqual(['astro', 'starlight', 'vitepress', 'one-theme']);
});

describe.each(DEMOS)('the $name demo', ({ name }) => {
  const folder = `examples/${name}/`;
  const pages = htmlFiles.filter((file) => file.startsWith(folder));

  it('has its pages, and none that are only for tests', () => {
    expect(pages).toEqual(PAGES[name]?.map((page) => folder + page));
  });

  // headers.test.ts has the header that keeps it out of search engines.
  it('is left out of the sitemap', () => {
    expect(readBuilt('sitemap-0.xml')).not.toContain(`/${folder}`);
  });

  it("has no link or file that leads out of it, but for the kit's menu, or nowhere", () => {
    const wrong = pages.flatMap((page) => {
      const address = new URL(page.replace(/index\.html$/, ''), SITE);
      return [...parseBuilt(page).querySelectorAll('[href], [src]')].flatMap((element) => {
        const href = element.getAttribute('href') ?? element.getAttribute('src') ?? '';
        const { origin, pathname } = new URL(href, address);
        const isFine =
          origin !== SITE ||
          ((KIT_LINKS.includes(href) || pathname.startsWith(`/${folder}`)) &&
            isBuilt(fileOf(pathname)));
        return isFine ? [] : [`${page}: ${href}`];
      });
    });
    expect(wrong).toEqual([]);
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
