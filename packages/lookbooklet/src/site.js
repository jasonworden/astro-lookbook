// What `init` finds out about a site, by reading its files. Nothing here writes.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * @typedef {'astro' | 'starlight' | 'vitepress'} Kind
 * @typedef {'npm' | 'pnpm' | 'yarn' | 'bun'} Manager
 * @typedef {{ dependencies?: Record<string, string>, devDependencies?: Record<string, string>, type?: string }} Manifest
 */

/** What a site of each kind is called, and the kit that it takes. */
export const KINDS = {
  astro: { label: 'an Astro site', kit: 'astro-lookbooklet' },
  starlight: { label: 'a Starlight site', kit: 'astro-lookbooklet' },
  vitepress: { label: 'a VitePress site', kit: 'vitepress-lookbooklet' },
};

/** A stop that the user can do something about. Its message is all that's shown. */
export class Stop extends Error {}

const FLAGS = 'Pass --astro, --starlight or --vitepress to say which it is.';

/**
 * @param {string} cwd
 * @returns {Manifest | undefined} The site's package.json, if it has one.
 */
export function readManifest(cwd) {
  const path = join(cwd, 'package.json');
  if (!existsSync(path)) return undefined;
  try {
    return JSON.parse(readFileSync(path, 'utf-8'));
  } catch {
    throw new Stop('package.json here isn’t valid JSON.');
  }
}

/**
 * @param {Manifest | undefined} manifest
 * @param {string} name
 */
export const dependsOn = (manifest, name) =>
  Boolean(manifest?.dependencies?.[name] ?? manifest?.devDependencies?.[name]);

/**
 * The site's kind, from what its package.json depends on.
 *
 * @param {Manifest | undefined} manifest
 * @returns {Kind}
 */
export function findKind(manifest) {
  if (!manifest) {
    throw new Stop(`There’s no package.json here. Run this in your site’s folder.`);
  }
  const astro = dependsOn(manifest, 'astro') || dependsOn(manifest, '@astrojs/starlight');
  const vitepress = dependsOn(manifest, 'vitepress');
  if (astro && vitepress) {
    throw new Stop(`This package.json has both Astro and VitePress. ${FLAGS}`);
  }
  if (vitepress) return 'vitepress';
  if (dependsOn(manifest, '@astrojs/starlight')) return 'starlight';
  if (astro) return 'astro';
  throw new Stop(`This package.json has no Astro, Starlight or VitePress. ${FLAGS}`);
}

/** Each lockfile and its package manager, in the order they're looked for. */
const LOCKFILES = /** @type {const} */ ([
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
  ['package-lock.json', 'npm'],
]);

/**
 * The package manager, from the nearest lockfile, so that a site inside a monorepo works. With no
 * lockfile, it's the one that ran this command, which says so in `npm_config_user_agent`.
 *
 * @param {string} cwd
 * @param {Record<string, string | undefined>} env
 * @returns {Manager}
 */
export function findManager(cwd, env) {
  for (let dir = cwd; ; dir = dirname(dir)) {
    for (const [file, manager] of LOCKFILES) {
      if (existsSync(join(dir, file))) return manager;
    }
    if (dirname(dir) === dir) break;
  }
  const agent = /^(npm|pnpm|yarn|bun)\//.exec(env['npm_config_user_agent'] ?? '')?.[1];
  return /** @type {Manager | undefined} */ (agent) ?? 'npm';
}

/**
 * The command that adds a package.
 *
 * @param {Manager} manager
 * @param {string} spec Such as `astro-lookbooklet@^1.0.0`.
 * @returns {[string, string[]]}
 */
export const addCommand = (manager, spec) => [
  manager,
  [manager === 'npm' ? 'install' : 'add', spec],
];

/**
 * The first of `names` that's a file in `dir`.
 *
 * @param {string} dir
 * @param {string[]} names
 */
export const firstOf = (dir, names) => names.find((name) => existsSync(join(dir, name)));

export const ASTRO_CONFIGS = ['mjs', 'ts', 'js', 'mts', 'cjs', 'cts'].map(
  (extension) => `astro.config.${extension}`,
);
const SCRIPTS = ['mts', 'ts', 'mjs', 'js'];
export const VITEPRESS_CONFIGS = SCRIPTS.map((extension) => `config.${extension}`);
export const THEME_FILES = SCRIPTS.map((extension) => `index.${extension}`);

/**
 * The folder that holds `.vitepress/`, as a path from `cwd`: `.` or `docs`. A site with no config
 * yet has no such folder, so its home page marks the place.
 *
 * @param {string} cwd
 * @returns {string}
 */
export function findVitepressRoot(cwd) {
  const folders = ['.', 'docs'];
  const root =
    folders.find((dir) => existsSync(join(cwd, dir, '.vitepress'))) ??
    folders.find((dir) => existsSync(join(cwd, dir, 'index.md')));
  if (root) return root;
  throw new Stop(
    'There’s no .vitepress folder or index.md here or in docs/. Pass --root <dir> with the folder that your pages are in.',
  );
}
