// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { PAGES } from '../../src/content-sync/manifest';
import { parse, walk } from '../../src/lib/markdown';
import { SITE_PAGES } from '../../src/lib/site-pages';
import { SITE } from '../../src/site';
import { fileOf, htmlFiles, isBuilt, parseBuilt, readBuilt } from './dist';

/** What's wrong with a link to this site, or nothing. */
function problem(url: URL): string | undefined {
  const file = fileOf(url.pathname);
  if (!isBuilt(file)) return 'no page';
  const id = decodeURIComponent(url.hash.slice(1));
  if (id && file.endsWith('.html') && !parseBuilt(file).getElementById(id)) return 'no heading';
  return undefined;
}

describe.each(htmlFiles)('%s', (file) => {
  const address = new URL(file.replace(/index\.html$/, ''), SITE);
  const links = [...parseBuilt(file).querySelectorAll('a[href]')];

  it('has no link that leads nowhere on this site', () => {
    const broken = links.flatMap((link) => {
      const href = link.getAttribute('href') ?? '';
      const url = new URL(href, address);
      const wrong = url.origin === SITE && problem(url);
      return wrong ? [`${href}: ${wrong}`] : [];
    });
    expect(broken).toEqual([]);
  });

  it('opens the links to other sites in a new tab, and no others', () => {
    for (const link of links) {
      const url = new URL(link.getAttribute('href') ?? '', address);
      if (!url.protocol.startsWith('http')) continue;
      // The kit's own links open in a new tab on every site, and on this one they lead to it.
      if (link.matches('.sg-about-link, .sg-credit-link')) continue;
      const isElsewhere = url.origin !== SITE;
      expect(link.getAttribute('target'), url.href).toBe(isElsewhere ? '_blank' : null);
      if (isElsewhere) expect(link.getAttribute('rel'), url.href).toMatch(/\bnoopener\b/);
    }
  });
});

/** The links to this site in a text file, wherever they are in it. */
const siteLinks = (text: string) => text.match(new RegExp(`${SITE}[^\\s)>"\`]*`, 'g')) ?? [];

const markdownFiles = [
  ...PAGES.map(({ slug }) => `${slug}.md`),
  ...SITE_PAGES.map(({ markdown }) => markdown.slice(1)),
];

it.each(['llms.txt', 'AGENTS.md', 'skill.md', 'recipes.md', 'fix-gaps.md', ...markdownFiles])(
  '%s has no link that leads nowhere on this site',
  (file) => {
    expect(siteLinks(readBuilt(file)).filter((href) => problem(new URL(href)))).toEqual([]);
  },
);

it.each(markdownFiles)(
  '%s has no relative link, which would lead nowhere outside the page',
  (file) => {
    const relative = [...walk(parse(readBuilt(file)))].flatMap((node) => {
      const hrefs =
        node.type === 'html'
          ? [...(node.value ?? '').matchAll(/\s(?:href|src)=["']?([^"'\s>]+)/gi)].map(
              ([, href]) => href,
            )
          : [node.url];
      return hrefs.filter((href) => href !== undefined && !/^(?:https?:\/\/|mailto:)/.test(href));
    });
    expect(relative).toEqual([]);
  },
);
