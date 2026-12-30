// @vitest-environment node
import { expect, it } from 'vitest';
import { DEMOS } from '../../scripts/demos.mjs';
import { distFiles, fileOf, htmlFiles, readBuilt } from './dist';

/** Cloudflare's rules: a pattern, then its headers under it. `*` is anything and `:name` one folder. */
const rules = readBuilt('_headers')
  .replace(/^\s*#.*\n/gm, '')
  .split(/\n(?=\S)/)
  .map((block) => {
    const [pattern = '', ...lines] = block.trim().split('\n');
    const matcher = pattern
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/:\w+/g, '[^/]+')
      .replaceAll('*', '.*');
    const headers = lines.map((line) => line.trim().split(/:\s*(.*)/, 2) as [string, string]);
    return { matches: new RegExp(`^${matcher}$`), headers };
  });

/** What Cloudflare adds for a path. */
const headersOf = (path: string) =>
  Object.fromEntries(
    rules.filter(({ matches }) => matches.test(path)).flatMap(({ headers }) => headers),
  );

it('sends every file with the two headers for safety', () => {
  for (const path of ['/', '/docs/astro/', '/_astro/x.js', '/examples/vitepress/', '/llms.txt']) {
    expect(headersOf(path), path).toMatchObject({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
  }
});

// Cloudflare has the right type for each file. A rule's type also goes out with the 404 page, for an
// address like /gone.md, and the browser then shows that page's HTML as text.
it('leaves the type of a file to Cloudflare', () => {
  const names = rules.flatMap(({ headers }) => headers.map(([name]) => name.toLowerCase()));
  expect(names).toContain('cache-control');
  expect(names).not.toContain('content-type');
});

it('keeps a file for a year only if its name changes with it', () => {
  // Not the folders, which have no extension.
  const files = distFiles.filter((file) => /\.\w+$/.test(file));
  const kept = files.filter((file) => headersOf(`/${file}`)['Cache-Control']);
  for (const file of kept) {
    expect(headersOf(`/${file}`)['Cache-Control']).toBe('public, max-age=31536000, immutable');
    // Vite's hash has 8 characters, and Expressive Code's 5.
    expect(file).toMatch(/[.-][\w-]{8}(_\w+)?(\.lean)?\.\w+$|\/ec\.\w{5}\.\w+$/);
  }
  const folders = new Set(kept.map((file) => file.replace(/\/(chunks\/)?[^/]*$/, '')));
  expect([...folders].sort()).toEqual(
    [
      '_astro',
      ...DEMOS.map(
        ({ name, tool }) => `examples/${name}/${tool === 'astro' ? '_astro' : 'assets'}`,
      ),
    ].sort(),
  );
});

it('keeps the demos out of search engines, and nothing else', () => {
  const hidden = (path: string) => headersOf(path)['X-Robots-Tag'];
  for (const { name } of DEMOS) {
    const pages = htmlFiles.filter((file) => file.startsWith(`examples/${name}/`));
    expect(pages, name).toContain(`examples/${name}/index.html`);
    for (const page of pages) {
      expect(hidden(`/${page.replace(/index\.html$/, '')}`), page).toBe('noindex');
    }
  }
  const pages = [...readBuilt('sitemap-0.xml').matchAll(/<loc>([^<]+)/g)].map(
    ([, address = '']) => new URL(address).pathname,
  );
  expect(pages).toContain('/examples/');
  for (const page of pages) {
    expect(distFiles).toContain(fileOf(page));
    expect(hidden(page), page).toBeUndefined();
  }
});
