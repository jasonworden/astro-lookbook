// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const src = join(import.meta.dirname, '../src');

// ESLint holds the site's CSS to its browser target, and reads .css files only.
it('keeps its CSS in .css files, not in <style> blocks', () => {
  // The pages made from the packages' Markdown have `<style>` in their samples.
  const generated = join('content', 'docs', 'docs');
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.(?:astro|mdx?|html)$/.test(file) && !file.startsWith(generated),
  );
  expect(files).toContain(join('pages', 'style-guide.astro'));
  const withStyles = files.filter((file) =>
    /<style\b/i.test(readFileSync(join(src, file), 'utf8')),
  );
  expect(withStyles).toEqual([]);
});

// `(max-width: 49.99rem)` beside `(min-width: 50rem)` leaves widths between the two, which a zoomed
// page can have, with neither.
it('ends one range of widths where the next starts', () => {
  const files = readdirSync(join(src, 'styles')).filter((file) => file.endsWith('.css'));
  expect(files).toContain('header.css');
  const gaps = files.flatMap((file) =>
    [
      ...readFileSync(join(src, 'styles', file), 'utf8').matchAll(
        /@(?:media|container)[^{]*max-width:\s*\d+\.\d[^{]*/g,
      ),
    ].map(([rule]) => `${file}: ${rule.trim()}`),
  );
  expect(gaps).toEqual([]);
});

// The style guide says which colors have no name, and theme.css has the ones that do.
it('types no color that the known gaps leave out', () => {
  const gaps = readFileSync(join(src, 'style-guide', 'Status.astro'), 'utf8');
  const files = readdirSync(join(src, 'styles')).filter((file) => file !== 'theme.css');
  const colors = new Set(
    files.flatMap((file) =>
      readFileSync(join(src, 'styles', file), 'utf8').match(/#[\da-f]{6}\b/g),
    ),
  );
  expect(colors).toContain('#ffffff');
  expect([...colors].filter((color) => !gaps.includes(color ?? ''))).toEqual([]);
});
