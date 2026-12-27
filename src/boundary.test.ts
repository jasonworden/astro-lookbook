// The kit is meant to work in any Astro site, so nothing in it may lean on the site around it.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const sourceDir = dirname(fileURLToPath(import.meta.url));
/** The package's own, for its version. npm always packs it, so it's there on every site. */
const manifest = join(sourceDir, '../package.json');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /(?<!\.test)\.(js|ts|astro|css)$/.test(entry.name) ? [full] : [];
  });
}

// `from '…'`, `import '…'`, `import('…')`, `@import '…'` and `@import url('…')`, in any quotes.
const importRe = /(?:\bfrom|\bimport)\s*\(?\s*(?:url\(\s*)?(['"`])(.+?)\1/g;
// `@import url(…)` with no quotes.
const bareUrlRe = /@import\s+url\(\s*([^'"\s)]+)/g;
// `import.meta.glob` isn't allowed at all, because its patterns are too varied to check here.
const banned = /import\.meta\.glob|--(?:brand|theme|color)-/gi;

function leaks(file: string): string[] {
  const source = readFileSync(file, 'utf-8');
  const imports = [
    ...[...source.matchAll(importRe)].map((match) => match[2]!),
    ...[...source.matchAll(bareUrlRe)].map((match) => match[1]!),
  ].filter((path) => {
    if (path.startsWith('@/')) return true;
    if (!path.startsWith('.') && !path.startsWith('/')) return false;
    const target = resolve(dirname(file), path);
    return target !== sourceDir && target !== manifest && !target.startsWith(sourceDir + sep);
  });
  return [...imports, ...(source.match(banned) ?? [])];
}

it('needs Starlight only in its Starlight part', () => {
  const using = sourceFiles(sourceDir).filter((file) =>
    /@astrojs\/starlight|postcss/.test(readFileSync(file, 'utf-8')),
  );
  expect(using.length).toBeGreaterThan(0);
  expect(using.filter((file) => dirname(file) !== join(sourceDir, 'starlight'))).toEqual([]);
});

describe('the boundary of the kit', () => {
  for (const file of sourceFiles(sourceDir)) {
    it(`${relative(sourceDir, file)} takes nothing from the site`, () => {
      expect(leaks(file)).toEqual([]);
    });
  }
});
