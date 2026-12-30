// @vitest-environment node
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { plan } from '../../packages/lookbooklet/src/plan.js';
import { KINDS } from '../../packages/lookbooklet/src/site.js';
import {
  FIX_GAPS_COMMAND,
  INIT_COMMAND,
  INSTALL_COMMANDS,
  NEEDS,
  STYLE_GUIDE_COMMAND,
} from '../src/lib/commands';
import { FILE_LISTS, treeOf } from '../src/lib/file-lists';

// What the home page says about the command and the skill goes stale when they change.

const root = join(import.meta.dirname, '../..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');

const sites: string[] = [];
afterEach(() => {
  for (const site of sites.splice(0)) rmSync(site, { recursive: true, force: true });
});

/** What `init` would do in a site with these files. */
function planFor(files: string[], uses: string[]) {
  const site = mkdtempSync(join(tmpdir(), 'lookbooklet-home-'));
  sites.push(site);
  for (const file of files) {
    mkdirSync(dirname(join(site, file)), { recursive: true });
    writeFileSync(join(site, file), '');
  }
  const dependencies = Object.fromEntries(uses.map((name) => [name, '*']));
  writeFileSync(join(site, 'package.json'), JSON.stringify({ dependencies }));
  return plan(site, { version: '1.0.0', env: {} });
}

describe.each(FILE_LISTS)(
  'the files of a site made with $label',
  ({ kind, uses, entries, note }) => {
    const files = entries.filter(({ path }) => !path.endsWith('/'));
    const own = files.filter(({ isAdded }) => !isAdded).map(({ path }) => path);
    const added = files.filter(({ isAdded }) => isAdded).map(({ path }) => path);

    it('has every file that the command writes, and no other, marked as added', () => {
      const todo = planFor(own, uses);
      expect(todo.kind).toBe(kind);
      expect(todo.files.filter(({ exists }) => exists)).toEqual([]);
      expect(todo.files.map(({ path }) => path).sort()).toEqual([...added].sort());
    });

    it("says what's left to do", () => {
      const { change, address } = planFor(own, uses);
      if (change) {
        expect(own).toContain(change.file);
        expect(note).toBe('Then add the plugin. The command prints the lines.');
      } else {
        expect(note).toBe(`Start your site and open \`${address}\`.`);
      }
    });

    it('shows each file by its name in the folder that it stands under', () => {
      const folders: string[] = [];
      for (const { path, name, depth } of treeOf(entries)) {
        folders.length = depth;
        expect(folders.join('') + name).toBe(path);
        if (name.endsWith('/')) folders.push(name);
      }
    });
  },
);

it('covers every kind of site that the command knows', () => {
  expect(FILE_LISTS.map(({ kind }) => kind).sort()).toEqual(Object.keys(KINDS).sort());
});

it('has the commands that the READMEs have', () => {
  expect(read('packages/lookbooklet/README.md')).toContain(`\n${INIT_COMMAND}\n`);
  expect(read('README.md')).toContain(`\n${INSTALL_COMMANDS.join('\n')}\n`);
  expect(read('README.md')).toContain(`\n${STYLE_GUIDE_COMMAND}\n`);
  expect(read('README.md')).toContain(`\n${FIX_GAPS_COMMAND}\n`);
});

it('runs skills that the plugin has', () => {
  const { name } = JSON.parse(read('.claude-plugin/plugin.json'));
  const skills = readdirSync(join(root, 'skills')).map((skill) => `/${name}:${skill}`);
  expect([STYLE_GUIDE_COMMAND, FIX_GAPS_COMMAND].sort()).toEqual(skills.sort());
});

it('names the oldest versions that the kits take', () => {
  /** The oldest version in the range that a kit has for `name`, without the zeros at its end. */
  const oldest = (kit: string, name: string) => {
    const { peerDependencies } = JSON.parse(read(`packages/${kit}/package.json`));
    const [version = ''] = /\d+(?:\.\d+)*/.exec(peerDependencies[name]) ?? [];
    return version.replace(/(?:\.0)+$/, '');
  };
  const astro = `Astro ${oldest('astro', 'astro')}`;
  const starlight = `Starlight ${oldest('astro', '@astrojs/starlight')}`;
  const vitepress = `VitePress ${oldest('vitepress', 'vitepress')}`;
  expect(NEEDS).toBe(`Needs ${astro}, ${starlight} or ${vitepress}.`);
  expect(read('docs-site/src/content/docs/agents.mdx')).toContain(
    `${astro}, ${starlight} and ${vitepress}, or later.`,
  );
});
