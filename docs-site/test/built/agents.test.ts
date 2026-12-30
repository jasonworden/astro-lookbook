// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { PAGES } from '../../src/content-sync/manifest';
import { INIT_COMMAND, SKILL_COMMANDS } from '../../src/lib/commands';
import { SITE_PAGES } from '../../src/lib/site-pages';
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

it('says what lookbooklet is in llms.txt, and lists every page', () => {
  const text = readBuilt('llms.txt');
  expect(text).toMatch(/^# lookbooklet\n\n> A style guide page for your Astro or VitePress site/);
  for (const { slug } of PAGES) expect(text).toContain(`(${SITE}/${slug}.md): `);
  for (const { markdown, title, description } of SITE_PAGES) {
    expect(text).toContain(`- [${title}](${SITE}${markdown}): ${description}`);
  }
  expect(text).toContain(`(${SITE}/style-guide/)`);
});

// The words of a Copy button once ran two commands together.
it.each(['llms-full.txt', 'llms-small.txt', 'agents/index.md'])(
  'has each command for an agent in a block of its own in %s, without "Copy"',
  (file) => {
    const text = readBuilt(file);
    for (const command of SKILL_COMMANDS) {
      expect(text).toMatch(new RegExp(`^\`\`\`\\w*\\n${command}\\n\`\`\`$`, 'm'));
    }
    expect(text).not.toMatch(/^Copy$|`Copy/m);
  },
);

it.each(['llms-full.txt', 'theme-authors.md'])('has the command by itself in %s', (file) => {
  const [, page = ''] = readBuilt(file).split('# Show your whole theme on one page\n');
  expect(page).toMatch(new RegExp(`^\`\`\`\\w*\\n${INIT_COMMAND}\\n\`\`\`$`, 'm'));
});

it('names each page once in llms-full.txt', () => {
  const lines = readBuilt('llms-full.txt').split('\n');
  for (const { title } of SITE_PAGES) {
    expect(lines.filter((line) => line === `# ${title}`)).toHaveLength(1);
  }
});
