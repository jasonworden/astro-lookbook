// @vitest-environment node
// "Vite versions" in CONTRIBUTING.md has the rules that these hold.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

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

// Each alpha can change what the package depends on, so all of them move together.
it('has one version of VitePress 2, which is the oldest that the package allows', () => {
  const version = manifest('examples/vitepress-2/package.json').dependencies['vitepress'];
  expect(version).toMatch(/^2\.\d+\.\d+/);
  expect(kit['vitepress-2']).toBe(`npm:vitepress@${version}`);
  expect(peers['vitepress']!.split(' || ')).toContain(`^${version}`);
});

// Dependabot once lowered the root's to raise the other.
it('keeps the root’s Vite ahead of the one that VitePress 1 runs on', () => {
  expect(major(root['vite']!)).toBeGreaterThan(major(override!));
});
