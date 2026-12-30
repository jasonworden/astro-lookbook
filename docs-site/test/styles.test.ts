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
