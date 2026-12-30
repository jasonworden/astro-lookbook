// @vitest-environment node
// "Vite versions" in CONTRIBUTING.md has the rules that these hold.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { byVersion } from './update-vitepress.mjs';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf-8');
type Versions = Record<string, string>;
const manifest = (path: string) =>
  JSON.parse(read(path)) as Record<
    'dependencies' | 'devDependencies' | 'peerDependencies',
    Versions
  >;
const { devDependencies: root } = manifest('package.json');
const { devDependencies: kit, peerDependencies: peers } = manifest(
  'packages/vitepress/package.json',
);

/** The range that pnpm-workspace.yaml makes VitePress 1 use. */
const override = /^overrides:\n(?: {2}.*\n)*? {2}'vitepress@1>vite': (\S+)$/m.exec(
  read('pnpm-workspace.yaml'),
)?.[1];
const lockfile = read('pnpm-lock.yaml');
/** Every version of a package that is installed, from the lockfile's `packages:` list. */
const installed = (name: string) =>
  [...lockfile.matchAll(new RegExp(`^ {2}'?${name}@(\\d[^:(']*)'?:$`, 'gm'))].map(
    (match) => match[1]!,
  );
const major = (version: string) => Number(/\d+/.exec(version)?.[0]);

it('runs VitePress 1 on the Vite that its package is tested with', () => {
  expect(override).toBeDefined();
  expect(kit['vite']).toBe(override);
});

it('installs that Vite and the root’s, and no other', () => {
  expect(installed('vite').map(major).sort()).toEqual(
    [major(override!), major(root['vite']!)].sort(),
  );
});

// VitePress 2 brings its own Vite, which has to be the root's: the test above allows no third one.
it('tests the package with the Vite of VitePress 2 too', () => {
  expect(kit['vite-8']).toBe(`npm:vite@${root['vite']}`);
});

// An update that puts one version everywhere would drop the tests on the other, and still pass them.
it('runs one example on VitePress 1 and the other on VitePress 2', () => {
  const example = (name: string) =>
    major(manifest(`examples/${name}/package.json`).dependencies['vitepress']!);
  expect(example('vitepress')).toBe(1);
  expect(example('vitepress-2')).toBe(2);
  expect(installed('vitepress').map(major).sort()).toEqual([1, 2]);
});

// With a range, the lockfile would keep the package on the old one when the example moves.
it('has one version of VitePress 1', () => {
  const version = manifest('examples/vitepress/package.json').dependencies['vitepress']!;
  expect(version).toMatch(/^1\.\d+\.\d+$/);
  expect(kit['vitepress']).toBe(version);
  const oneTheme = manifest('examples/vitepress-one-theme/package.json');
  expect(oneTheme.dependencies['vitepress']).toBe(version);
});

// Each alpha can change what the package depends on, so all of them move together.
it('has one version of VitePress 2, which the package allows', () => {
  const version = manifest('examples/vitepress-2/package.json').dependencies['vitepress']!;
  expect(version).toMatch(/^2\.\d+\.\d+/);
  expect(kit['vitepress-2']).toBe(`npm:vitepress@${version}`);
  const [first, oldest, ...others] = peers['vitepress']!.split(' || ^');
  expect([first, others]).toEqual(['^1.6.0', []]);
  // An alpha can break the next one, so the only one tested is the oldest allowed.
  if (version.includes('-')) expect(oldest).toBe(version);
  else expect(byVersion(oldest!, version)).toBeLessThanOrEqual(0);
});

// Dependabot once lowered the root's to raise the other.
it('keeps the root’s Vite ahead of the one that VitePress 1 runs on', () => {
  expect(major(root['vite']!)).toBeGreaterThan(major(override!));
});
