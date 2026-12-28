// @vitest-environment node
// The kit is meant to work in any site, so nothing in it may lean on the site around it, or on
// anything that a package doesn't bring with it.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));
const coreDir = join(root, 'core');
const packagesDir = join(root, 'packages');
const astroDir = join(packagesDir, 'astro/src');

// `statSync` follows links, so a package's `src/core` counts as the package's own, as it is once
// packed.
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /(?<!\.test)\.(js|ts|astro|css)$/.test(name) ? [full] : [];
  });
}

// `from '…'`, `import '…'`, `import('…')`, `@import '…'` and `@import url('…')`, in any quotes.
const importRe = /(?:\bfrom|\bimport)\s*\(?\s*(?:url\(\s*)?(['"`])(.+?)\1/g;
// `@import url(…)` with no quotes.
const bareUrlRe = /@import\s+url\(\s*([^'"\s)]+)/g;
// `import.meta.glob` isn't allowed at all, because its patterns are too varied to check here.
const banned = /import\.meta\.glob|--(?:brand|theme|color)-/gi;
// Prose such as "from `data-sg-width`" reads like an import, and so does a type that JSDoc names with
// `import('…')`. Nothing loads either, so comments don't count toward a package's dependencies.
const comments = /\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm;

const imported = (source: string) => [
  ...[...source.matchAll(importRe)].map((match) => match[2]!),
  ...[...source.matchAll(bareUrlRe)].map((match) => match[1]!),
];

/** What one side of the boundary may import. */
interface Home {
  dir: string;
  /** Files outside `dir` that are fine to import. */
  files: string[];
  dependencies: string[];
}

function leaks(file: string, { dir, files, dependencies }: Home): string[] {
  const source = readFileSync(file, 'utf-8');
  const paths = imported(source).filter((path) => {
    if (!path.startsWith('.') && !path.startsWith('/')) return false;
    const target = resolve(dirname(file), path);
    return target !== dir && !files.includes(target) && !target.startsWith(dir + sep);
  });
  const modules = imported(source.replace(comments, '')).filter(
    (path) =>
      !path.startsWith('.') &&
      !path.startsWith('/') &&
      // The plugin's own virtual modules.
      !path.startsWith('virtual:') &&
      !path.startsWith('node:') &&
      !builtinModules.includes(path) &&
      !dependencies.some((name) => path === name || path.startsWith(`${name}/`)),
  );
  return [...paths, ...modules, ...(source.match(banned) ?? [])];
}

const packages = readdirSync(packagesDir).map((name): [string, Home] => {
  // The package's own, for its version. npm always packs it, so it's there on every site.
  const manifest = join(packagesDir, name, 'package.json');
  const { dependencies, peerDependencies } = JSON.parse(readFileSync(manifest, 'utf-8')) as {
    dependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
  };
  return [
    `packages/${name}`,
    {
      dir: join(packagesDir, name, 'src'),
      files: [manifest],
      dependencies: Object.keys({ ...dependencies, ...peerDependencies }),
    },
  ];
});

const homes: [string, Home][] = [
  ['core', { dir: coreDir, files: [], dependencies: [] }],
  ...packages,
];

it('needs Starlight only in its Starlight part', () => {
  const using = [...sourceFiles(astroDir), ...sourceFiles(coreDir)].filter((file) =>
    /@astrojs\/starlight|postcss/.test(readFileSync(file, 'utf-8')),
  );
  expect(using.length).toBeGreaterThan(0);
  expect(using.filter((file) => dirname(file) !== join(astroDir, 'starlight'))).toEqual([]);
});

describe.each(homes)('the boundary of %s', (_name, home) => {
  for (const file of sourceFiles(home.dir)) {
    it(`${relative(home.dir, file)} takes nothing from outside`, () => {
      expect(leaks(file, home)).toEqual([]);
    });
  }
});
