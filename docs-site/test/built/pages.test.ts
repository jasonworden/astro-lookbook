// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { PAGES } from '../../src/content-sync/manifest';
import { SITE_PAGES } from '../../src/lib/site-pages';
import { REPO, SITE } from '../../src/site';
import { htmlFiles, isBuilt, parseBuilt, readBuilt } from './dist';

const attribute = (page: Document, selector: string, name: string) =>
  page.querySelector(selector)?.getAttribute(name);

describe.each(PAGES)('$slug', ({ slug, title, browserTitle = title, description, source }) => {
  const file = `${slug}/index.html`;

  it('has one heading, a title, a description and its address', () => {
    const page = parseBuilt(file);
    expect([...page.querySelectorAll('h1')].map((h1) => h1.textContent?.trim())).toEqual([title]);
    expect(page.querySelector('title')?.textContent).toBe(`${browserTitle} | lookbooklet`);
    expect(attribute(page, 'meta[property="og:title"]', 'content')).toBe(browserTitle);
    expect(attribute(page, 'meta[name="description"]', 'content')).toBe(description);
    expect(attribute(page, 'link[rel="canonical"]', 'href')).toBe(`${SITE}/${slug}/`);
  });

  it('has a Markdown version, and links to it', () => {
    expect(readBuilt(`${slug}.md`).startsWith(`# ${title}\n\n> ${description}\n\n`)).toBe(true);
    expect(attribute(parseBuilt(file), 'link[type="text/markdown"]', 'href')).toBe(
      `${SITE}/${slug}.md`,
    );
  });

  it('can be edited on GitHub', () => {
    expect(parseBuilt(file).querySelector(`a[href="${REPO}/edit/main/${source}"]`)).not.toBeNull();
  });

  it('links to a page of the site, not to its file on GitHub', () => {
    for (const text of [readBuilt(file), readBuilt(`${slug}.md`)]) {
      expect(text).not.toContain('github.com/jasonworden/lookbooklet/blob/main/packages/');
    }
  });

  it("keeps the file's own quotes", () => {
    // Not the headings, where Starlight adds a label with quotes of its own.
    const text = parseBuilt(file).querySelectorAll('.sl-markdown-content :is(p, li, td)');
    expect(text.length).toBeGreaterThan(0);
    for (const { textContent } of text) expect(textContent).not.toMatch(/[‘’“”]/);
  });
});

describe.each(SITE_PAGES)('$slug', ({ slug, title, description, markdown }) => {
  const file = `${slug}/index.html`;

  it('has one heading, a title, a description and its address', () => {
    const page = parseBuilt(file);
    expect([...page.querySelectorAll('h1')].map((h1) => h1.textContent?.trim())).toEqual([title]);
    expect(page.querySelector('title')?.textContent).toBe(`${title} | lookbooklet`);
    expect(attribute(page, 'meta[name="description"]', 'content')).toBe(description);
    expect(attribute(page, 'link[rel="canonical"]', 'href')).toBe(`${SITE}/${slug}/`);
  });

  it('has a Markdown version with the same text, and links to it', () => {
    const text = readBuilt(markdown.slice(1));
    expect(text.startsWith(`# ${title}\n\n> ${description}\n\n`)).toBe(true);
    // No component is left, apart from one in a block of code.
    expect(text.replace(/^```[^]*?^```$/gm, '')).not.toMatch(/^(?:import |<|\{)/m);
    expect(attribute(parseBuilt(file), 'link[type="text/markdown"]', 'href')).toBe(
      `${SITE}${markdown}`,
    );
    const plain = text.replace(/\[([^\]]*)\]\([^)]*\)|[`*]/g, '$1').replace(/\s+/g, ' ');
    const parts = parseBuilt(file).querySelectorAll('.band :is(h2, h3, p, li, code)');
    expect(parts.length).toBeGreaterThan(5);
    for (const part of parts) {
      if (part.querySelector('p, li, code, picture, a')) continue;
      expect(plain).toContain(part.textContent?.trim().replace(/\s+/g, ' '));
    }
  });
});

describe('the sidebar', () => {
  const links = (file: string) =>
    [...parseBuilt(file).querySelectorAll('.page-list a[href^="/"]')].map((link) =>
      link.getAttribute('href'),
    );

  it.each([
    ['astro', 'vitepress'],
    ['vitepress', 'astro'],
  ] as const)('of a page for %s has nothing for %s', (kit, other) => {
    for (const { slug } of PAGES.filter((page) => page.kit === kit)) {
      const found = links(`${slug}/index.html`);
      for (const page of PAGES.filter((page) => page.kit === kit)) {
        expect(found, slug).toContain(`/${page.slug}/`);
      }
      expect(
        found.filter((href) => href?.startsWith(`/docs/${other}/`)),
        slug,
      ).toEqual([]);
      expect(attribute(parseBuilt(`${slug}/index.html`), '.page-list [aria-current]', 'href')).toBe(
        `/${slug}/`,
      );
    }
  });

  it.each(['docs/init/index.html', 'index.html', 'agents/index.html', '404.html'])(
    "isn't on %s",
    (file) => {
      expect(parseBuilt(file).querySelector('nav.sidebar')).toBeNull();
    },
  );
});

it.each(['astro', 'vitepress'] as const)(
  'the links to the next page go through the docs for %s, and end there',
  (kit) => {
    const pages = PAGES.filter((page) => page.kit === kit).map(({ slug }) => `/${slug}/`);
    const visited = [`/docs/${kit}/`];
    for (;;) {
      const page = parseBuilt(`${visited.at(-1)?.slice(1)}index.html`);
      const next = attribute(page, 'a[rel="next"]', 'href');
      if (!next) break;
      visited.push(next);
      expect(visited.length).toBeLessThanOrEqual(pages.length);
    }
    expect(visited).toEqual(pages);
    expect(attribute(parseBuilt(`docs/${kit}/index.html`), 'a[rel="prev"]', 'href')).toBe(
      undefined,
    );
  },
);

it('/docs/ leads to the Astro docs', () => {
  expect(readBuilt('docs/index.html')).toMatch(
    /http-equiv="refresh" content="0;url=\/docs\/astro\/"/,
  );
});

it('the 404 page has no address of its own, and search engines leave it out', () => {
  expect(isBuilt('404.html')).toBe(true);
  const page = parseBuilt('404.html');
  expect(page.querySelectorAll('h1')).toHaveLength(1);
  expect(page.querySelector('link[rel="canonical"], meta[property="og:url"]')).toBeNull();
  expect(attribute(page, 'meta[name="robots"]', 'content')).toBe('noindex, follow');
});

/** The words that run into a part of their line: Astro drops a line break beside a tag. */
function runTogether(page: Document): string[] {
  return [...page.querySelectorAll('body :is(p, li, td, dd, h1, h2, h3, h4) :is(code, a, strong)')]
    .filter((part) => !part.closest('pre'))
    .flatMap((part) => {
      const before = part.previousSibling?.nodeType === 3 ? part.previousSibling.textContent : '';
      const after = part.nextSibling?.nodeType === 3 ? part.nextSibling.textContent : '';
      return /[\p{L}\p{N}]$/u.test(before ?? '') || /^[\p{L}\p{N}]/u.test(after ?? '')
        ? [`${before?.slice(-20)}[${part.textContent}]${after?.slice(0, 20)}`]
        : [];
    });
}

it('has a space between a word and the code, link or bold text beside it', () => {
  const pages = htmlFiles.filter(
    (file) => !file.startsWith('examples/') || file === 'examples/index.html',
  );
  expect(pages.length).toBeGreaterThan(PAGES.length + SITE_PAGES.length);
  const faults = pages.flatMap((file) =>
    runTogether(parseBuilt(file)).map((fault) => `${file}: ${fault}`),
  );
  expect(faults).toEqual([]);
});
