// Moves the Astro kit's examples and tests to another Astro and Starlight, to test the older ones that
// the package allows:
//
//   node scripts/use-astro.mjs 6.0.0 0.38.0
//
// Either can be a range, such as 6 for the newest Astro 6. Run `pnpm install --no-frozen-lockfile`
// after it, and don't commit what it changes. The `astro` workflow does this every week. See "Astro
// versions" in CONTRIBUTING.md.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Not docs-site/, which is only ever on the newest. */
const FILES = [
  'package.json',
  'packages/astro/package.json',
  'examples/basic/package.json',
  'examples/one-theme/package.json',
  'examples/starlight/package.json',
];

/**
 * A package.json with other versions of what it already depends on. What it asks of a site, in
 * `peerDependencies`, stays.
 *
 * @param {string} text
 * @param {Record<string, string>} versions
 */
export function use(text, versions) {
  const manifest = JSON.parse(text);
  for (const field of ['dependencies', 'devDependencies']) {
    for (const [name, version] of Object.entries(versions)) {
      if (manifest[field]?.[name]) manifest[field][name] = version;
    }
  }
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [astro, starlight] = process.argv.slice(2);
  if (!astro || !starlight)
    throw new Error('Usage: node scripts/use-astro.mjs <astro> <starlight>');
  // Vitest draws the components with Astro's Vite plugins, so the root needs the Vite of that Astro.
  // For a range, npm lists each version's, the newest last.
  const vite = [
    JSON.parse(
      execFileSync('npm', ['view', `astro@${astro}`, 'dependencies.vite', '--json'], {
        encoding: 'utf8',
      }),
    ),
  ]
    .flat()
    .at(-1);
  const root = new URL('../', import.meta.url);
  for (const file of FILES) {
    const url = new URL(file, root);
    const versions = {
      astro,
      '@astrojs/starlight': starlight,
      ...(file === 'package.json' && { vite }),
    };
    writeFileSync(url, use(readFileSync(url, 'utf8'), versions));
  }
  console.log(`Astro ${astro}, Starlight ${starlight}, Vite ${vite}`);
}
