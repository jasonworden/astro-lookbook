// What `init` will do in a site: the files to write, the kit to install, and what's left for the user.
import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ASTRO_CONFIGS,
  KINDS,
  Stop,
  THEME_FILES,
  VITEPRESS_CONFIGS,
  addCommand,
  dependsOn,
  findKind,
  findManager,
  findVitepressRoot,
  firstOf,
  readManifest,
} from './site.js';

const TEMPLATES = fileURLToPath(new URL('../templates/', import.meta.url));

/** @param {string} path A file in templates/. */
const template = (path) => readFileSync(join(TEMPLATES, path), 'utf-8');

/**
 * @typedef {import('./site.js').Kind} Kind
 * @typedef {{ path: string, content: string, exists: boolean }} File `path` is from the site's folder, with `/`.
 * @typedef {{ text: string, comment?: string }} Line One line of code to add, and a note beside it.
 * @typedef {{ file: string, lines: Line[] }} Change Lines for the user to add to a file of their own.
 * @typedef {object} Plan
 * @property {Kind} kind
 * @property {import('./site.js').Manager} manager
 * @property {File[]} files
 * @property {string} kit The package to install.
 * @property {boolean} installed Whether package.json has the kit already.
 * @property {[string, string[]]} command The command that installs it.
 * @property {Change} [change]
 * @property {string[]} notes
 * @property {string} address Where the page is, on the running site.
 */

/**
 * The lines for a config, which are kept as a file beside the pages. A `//` comment ends a line.
 *
 * @param {Kind} kind
 * @returns {Line[]}
 */
const configLines = (kind) =>
  template(`${kind}/config-lines.txt`)
    .trimEnd()
    .split('\n')
    .map((text) => {
      const [code = '', comment] = text.split(' // ');
      return comment ? { text: code, comment } : { text: code };
    });

/**
 * @param {string} cwd
 * @param {object} options
 * @param {Kind} [options.kind] From a flag. Otherwise it's found.
 * @param {string} [options.root] VitePress only: the folder that holds `.vitepress/`.
 * @param {string} options.version This command's version, which the kit shares.
 * @param {Record<string, string | undefined>} options.env
 * @returns {Plan}
 */
export function plan(cwd, { kind: asked, root, version, env }) {
  const manifest = readManifest(cwd);
  const kind = asked ?? findKind(manifest);
  if (root !== undefined && kind !== 'vitepress') {
    throw new Stop('--root is for a VitePress site. Astro’s pages are always in src/pages.');
  }
  const { kit } = KINDS[kind];

  /** @type {File[]} */
  const files = [];
  /** @type {(path: string, from: string) => void} */
  const add = (path, from) => {
    const normal = posix.normalize(path);
    files.push({ path: normal, content: template(from), exists: existsSync(join(cwd, normal)) });
  };

  /** @type {Pick<Plan, 'change' | 'notes' | 'address'>} */
  let rest;
  if (kind === 'vitepress') {
    rest = vitepress(cwd, root ?? findVitepressRoot(cwd), manifest, add);
  } else {
    add('src/pages/style-guide.astro', `${kind}/src/pages/style-guide.astro`);
    rest = { notes: [], address: '/style-guide/' };
    if (kind === 'starlight') rest.change = starlightChange(cwd);
  }

  const manager = findManager(cwd, env);
  return {
    kind,
    manager,
    files,
    kit,
    installed: dependsOn(manifest, kit),
    command: addCommand(manager, `${kit}@^${version}`),
    ...rest,
  };
}

/**
 * @param {string} cwd
 * @returns {Change}
 */
function starlightChange(cwd) {
  return {
    file: firstOf(cwd, ASTRO_CONFIGS) ?? 'your Astro config',
    lines: configLines('starlight'),
  };
}

/**
 * @param {string} cwd
 * @param {string} root
 * @param {import('./site.js').Manifest | undefined} manifest
 * @param {(path: string, from: string) => void} add
 * @returns {Pick<Plan, 'change' | 'notes' | 'address'>}
 */
function vitepress(cwd, root, manifest, add) {
  if (!existsSync(join(cwd, root))) throw new Stop(`There’s no folder ${root} here.`);
  const folder = posix.join(root, '.vitepress');
  const config = firstOf(join(cwd, folder), VITEPRESS_CONFIGS);

  // A new file, so it isn't an edit of the user's own.
  if (!config) add(`${folder}/config.mts`, 'vitepress/.vitepress/config.mts');
  // VitePress takes a `theme` folder to be the site's theme, and can't build without this file in it.
  if (!firstOf(join(cwd, folder, 'theme'), THEME_FILES)) {
    add(`${folder}/theme/index.ts`, 'vitepress/.vitepress/theme/index.ts');
  }
  add(`${folder}/theme/StyleGuidePage.vue`, 'vitepress/.vitepress/theme/StyleGuidePage.vue');
  add(`${root}/style-guide.md`, 'vitepress/style-guide.md');

  const notes = [
    'If your config sets srcDir, move style-guide.md there, and start its import with ../ in place of ./',
  ];
  /** @type {Pick<Plan, 'change' | 'notes' | 'address'>} */
  const rest = { notes, address: '/style-guide' };
  if (!config) return rest;

  // Node reads .mts and .mjs as ES modules whatever package.json says.
  if (/\.[jt]s$/.test(config) && manifest?.type !== 'module') {
    notes.unshift(
      `The plugin’s import needs an ES module: rename ${config} to config.mts, or put "type": "module" in your package.json.`,
    );
  }
  rest.change = {
    file: posix.join(folder, config),
    lines: configLines('vitepress'),
  };
  return rest;
}
