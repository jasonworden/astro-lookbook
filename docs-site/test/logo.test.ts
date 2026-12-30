// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const root = join(import.meta.dirname, '../..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const shapes = (file: string) => [...read(file).matchAll(/\sd="([^"]+)"/g)].map(([, d]) => d ?? '');

it('draws the logo in the header as it is in logo/', () => {
  const [, , word = 'none'] = shapes('logo/lockup.svg');
  expect(shapes('docs-site/src/components/Logo.astro')).toEqual([
    ...shapes('logo/mark-mono.svg'),
    ...shapes('logo/mark.svg'),
    word,
  ]);
});

// `pnpm icons` copies it, so a change to the logo without a run of it shows here.
it('has the logo as its icon', () => {
  expect(read('docs-site/public/favicon.svg')).toBe(read('logo/mark-16.svg'));
});
