// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { PAGES } from '../../src/content-sync/manifest';
import { SITE } from '../../src/site';
import { isBuilt, readBuilt } from './dist';

const skill = (file: string) =>
  readFileSync(join(import.meta.dirname, '../../../skills/lookbooklet-style-guide', file), 'utf8');

it.each([
  'llms.txt',
  'llms-full.txt',
  'AGENTS.md',
  'skill.md',
  'recipes.md',
  'sitemap-index.xml',
  'robots.txt',
  '404.html',
])('has /%s', (file) => {
  expect(isBuilt(file)).toBe(true);
});

it('serves the skill as it is, apart from its links between the two files', () => {
  expect(readBuilt('recipes.md')).toBe(skill('recipes.md').replaceAll('](SKILL.md', '](skill.md'));
  expect(readBuilt('skill.md')).toBe(skill('SKILL.md'));
});

it('lists every docs page in AGENTS.md, as Markdown', () => {
  const text = readBuilt('AGENTS.md');
  expect(text).toContain('npx lookbooklet init');
  for (const { slug } of PAGES) expect(text).toContain(`(${SITE}/${slug}.md)`);
});

it('has the text of every docs page in llms-full.txt', () => {
  const text = readBuilt('llms-full.txt');
  for (const { description } of PAGES) expect(text).toContain(description);
});

it('has no word of a Copy button after a command in llms-full.txt', () => {
  expect(readBuilt('llms-full.txt')).not.toMatch(/`\s*Copy\b/);
});

it('lets every crawler in, and names the sitemap', () => {
  expect(readBuilt('robots.txt')).toBe(
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap-index.xml\n`,
  );
});

it('has every docs page in the sitemap, and not the 404 page', () => {
  const sitemap = readBuilt('sitemap-0.xml');
  for (const { slug } of PAGES) expect(sitemap).toContain(`<loc>${SITE}/${slug}/</loc>`);
  expect(sitemap).not.toContain('404');
});
