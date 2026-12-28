// @vitest-environment node
// "Vite versions" in CONTRIBUTING.md has the rules that these hold.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf-8');
const devDependencies = (path: string) =>
  (JSON.parse(read(path)) as { devDependencies: Record<string, string> }).devDependencies;

/** The range that pnpm-workspace.yaml makes VitePress use. */
const override = /^overrides:\n(?: {2}.*\n)*? {2}'vitepress>vite': (\S+)$/m.exec(
  read('pnpm-workspace.yaml'),
)?.[1];
const lockfile = read('pnpm-lock.yaml');
/** Every version of a package that is installed, from the lockfile's `packages:` list. */
const installed = (name: string) =>
  [...lockfile.matchAll(new RegExp(`^ {2}'?${name}@(\\d[^:(']*)'?:$`, 'gm'))].map(
    (match) => match[1]!,
  );
const major = (version: string) => Number(/\d+/.exec(version)?.[0]);

it('runs VitePress on the Vite that its package is tested with', () => {
  expect(override).toBeDefined();
  expect(devDependencies('packages/vitepress/package.json')['vite']).toBe(override);
});

it('installs that Vite and the root’s, and no other', () => {
  const root = devDependencies('package.json')['vite']!;
  expect(installed('vite').map(major).sort()).toEqual([major(override!), major(root)].sort());
});

// Dependabot once lowered the root's to raise the other.
it('keeps the root’s Vite ahead of the one that VitePress runs on', () => {
  expect(major(devDependencies('package.json')['vite']!)).toBeGreaterThan(major(override!));
});
