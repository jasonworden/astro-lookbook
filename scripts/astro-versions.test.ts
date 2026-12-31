// @vitest-environment node
// "Astro versions" in CONTRIBUTING.md has the rules that these hold.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { use } from './use-astro.mjs';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf-8');
type Manifest = Record<
  'dependencies' | 'devDependencies' | 'peerDependencies',
  Record<string, string>
>;
const manifest = (path: string) => JSON.parse(read(path)) as Manifest;

const { peerDependencies: peers } = manifest('packages/astro/package.json');
const majors = peers['astro']!.split(' || ').map((range) =>
  Number(/^\^(\d+)\.0\.0$/.exec(range)?.[1]),
);
const oldestStarlight = /^>=(\d+\.\d+\.\d+)$/.exec(peers['@astrojs/starlight']!)?.[1];
const newest = Number(manifest('package.json').devDependencies['astro']!.split('.')[0]);

it('allows the Astro that the examples are on, and the major before it', () => {
  expect(majors).toEqual([newest - 1, newest]);
});

it('tests the oldest versions that it allows every week', () => {
  const legs = [
    ...read('.github/workflows/astro.yml').matchAll(/- astro: '(.+)'\n\s+starlight: '(.+)'/g),
  ].map(([, astro, starlight]) => [astro, starlight]);
  expect(legs).toContainEqual([`${majors[0]}.0.0`, oldestStarlight]);
});

it('names the oldest versions wherever people read what the kits need', () => {
  const starlight = oldestStarlight!.replace(/\.0$/, '');
  for (const path of [
    'docs-site/src/content/docs/agents.mdx',
    'docs-site/src/lib/commands.ts',
    'packages/lookbooklet/README.md',
    'skills/style-guide/SKILL.md',
  ]) {
    expect(read(path), path).toContain(`Astro ${majors[0]}, Starlight ${starlight} `);
  }
  expect(read('packages/astro/README.md')).toContain(`It needs Astro ${majors.join(' or ')}`);
});

it('moves only the versions that a package.json has, and not what it asks of a site', () => {
  const before = {
    dependencies: { astro: '7.5.0', other: '1.0.0' },
    peerDependencies: { astro: '^6.0.0 || ^7.0.0' },
  };
  const after = use(JSON.stringify(before), { astro: '6.0.0', '@astrojs/starlight': '0.38.0' });
  expect(JSON.parse(after)).toEqual({
    ...before,
    dependencies: { astro: '6.0.0', other: '1.0.0' },
  });
});
