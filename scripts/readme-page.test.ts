// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { completePage } from './readme-page.mjs';

it('takes each file by the name before it, and nothing after the section', () => {
  const readme = [
    '# Title',
    '',
    '## A complete page',
    '',
    'Save this as `a.ts`:',
    '',
    '```ts',
    'const a = 1;',
    '```',
    '',
    'Save this as `b.md`, and open',
    '`/b`:',
    '',
    '```md',
    '## Not a heading of the README',
    '```',
    '',
    '### Examples',
    '',
    'Save this as `c.ts`:',
    '',
    '```ts',
    '```',
  ].join('\n');
  expect(completePage(readme)).toEqual({
    'a.ts': 'const a = 1;\n',
    'b.md': '## Not a heading of the README\n',
  });
});

it('says so when there is nothing to take', () => {
  expect(() => completePage('# Title\n')).toThrow(/no "## A complete page"/);
  expect(() => completePage('\n## A complete page\n\nSoon.\n')).toThrow(/No "Save this as"/);
});

it('finds the four files of the VitePress README’s page', () => {
  const readme = readFileSync(new URL('../packages/vitepress/README.md', import.meta.url), 'utf-8');
  expect(Object.keys(completePage(readme))).toEqual([
    '.vitepress/config.mts',
    '.vitepress/theme/index.ts',
    'style-guide.md',
    '.vitepress/theme/StyleGuidePage.vue',
  ]);
});
