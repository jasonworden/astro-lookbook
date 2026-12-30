// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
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

  it('opens the links to other sites in its text in a new tab', () => {
    for (const link of links) {
      const url = new URL(link.getAttribute('href') ?? '', address);
      if (!link.closest('.sl-markdown-content') || !url.protocol.startsWith('http')) continue;
      const isElsewhere = url.origin !== SITE;
      expect(link.getAttribute('target'), url.href).toBe(isElsewhere ? '_blank' : null);
      if (isElsewhere) expect(link.getAttribute('rel'), url.href).toMatch(/\bnoopener\b/);
    }
  });
});

it.each(['llms.txt', 'AGENTS.md', 'skill.md', 'recipes.md', 'docs/astro.md', 'docs/init.md'])(
  '%s has no link that leads nowhere on this site',
  (file) => {
    const found = readBuilt(file).match(new RegExp(`${SITE}[^\\s)>\`]*`, 'g')) ?? [];
    expect(found.filter((href) => problem(new URL(href)))).toEqual([]);
  },
);
