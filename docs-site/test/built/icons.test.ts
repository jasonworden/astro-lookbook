// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SITE } from '../../src/site';
import { bytesOf, isBuilt, parseBuilt, readBuilt } from './dist';

/** The width and height in a PNG's header, as `1200x630`. */
const sizeOf = (png: Buffer) => `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;

describe.each(['index.html', 'docs/astro/index.html', '404.html'])('%s', (file) => {
  const page = parseBuilt(file);

  it('has a card for shared links, with its size', () => {
    const content = (property: string) =>
      page.querySelector(`meta[property="${property}"]`)?.getAttribute('content');
    expect(content('og:image')).toBe(`${SITE}/og-card.png`);
    expect(content('og:image:alt')).toBeTruthy();
    expect(`${content('og:image:width')}x${content('og:image:height')}`).toBe('1200x630');
    expect(sizeOf(bytesOf('og-card.png'))).toBe('1200x630');
  });

  it('links to icons that are there', () => {
    const links = page.querySelectorAll(
      'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"], link[rel="manifest"]',
    );
    const paths = [...links].map((link) => link.getAttribute('href') ?? '');
    expect(paths.toSorted()).toEqual([
      '/apple-touch-icon.png',
      '/favicon.ico',
      '/favicon.svg',
      '/site.webmanifest',
    ]);
    for (const path of paths) expect(isBuilt(path.slice(1)), path).toBe(true);
  });
});

it('has icons of the sizes that they are for', () => {
  const ico = bytesOf('favicon.ico');
  const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico.readUInt8(6 + 16 * i));
  expect(sizes).toEqual([16, 32, 48]);
  expect(sizeOf(bytesOf('apple-touch-icon.png'))).toBe('180x180');

  const { icons } = JSON.parse(readBuilt('site.webmanifest')) as {
    icons: { src: string; sizes: string }[];
  };
  expect(icons).toHaveLength(3);
  for (const { src, sizes: size } of icons) expect(sizeOf(bytesOf(src.slice(1))), src).toBe(size);
});

it('tints a phone’s browser bar with the violet of the header', () => {
  const css = readFileSync(join(import.meta.dirname, '../../src/styles/theme.css'), 'utf8');
  const violet = /--lb-violet: (#[\da-f]{6});/.exec(css)?.[1];
  const manifest = JSON.parse(readBuilt('site.webmanifest')) as { theme_color: string };
  expect(readBuilt('index.html')).toContain(`name="theme-color" content="${violet}"`);
  expect(manifest.theme_color).toBe(violet);
});
