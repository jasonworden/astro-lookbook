// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { completePage } from '../../../scripts/readme-page.mjs';
import { colorFor } from './paint.js';
import { run } from './run.js';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf-8');
const { version } = JSON.parse(read('../package.json')) as { version: string };

/** The part of the README that says how to get the skill. */
const SKILL = 'https://github.com/jasonworden/lookbooklet#let-an-agent-build-it';

const sites: string[] = [];
afterEach(() => {
  for (const site of sites.splice(0)) rmSync(site, { recursive: true, force: true });
});

/** A site's folder, with these files in it. An object is written as JSON. */
function site(files: Record<string, string | object> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'lookbooklet-init-'));
  sites.push(dir);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), typeof content === 'string' ? content : JSON.stringify(content));
  }
  return dir;
}

const uses = (...names: string[]) => ({
  dependencies: Object.fromEntries(names.map((name) => [name, '*'])),
});

type Options = {
  env?: Record<string, string>;
  color?: 'off' | 'basic' | 'full';
  /** The package manager's exit code. */
  exit?: number;
};

/** Runs the command in a site, with a package manager that only notes what it was asked. */
async function init(cwd: string, args: string[] = ['init'], options: Options = {}) {
  const { env = {}, color = 'off', exit = 0 } = options;
  let out = '';
  let err = '';
  const installs: string[] = [];
  const code = await run(args, {
    cwd,
    env,
    out: (text) => (out += text),
    err: (text) => (err += text),
    outColor: color,
    errColor: color,
    install: async (command, installArgs, where) => {
      expect(where).toBe(cwd);
      installs.push([command, ...installArgs].join(' '));
      return exit;
    },
  });
  return { code, out, err, installs };
}

describe('an Astro site', () => {
  it('gets the page and the kit, and no change to make', async () => {
    const dir = site({ 'package.json': uses('astro') });
    const { code, out, err, installs } = await init(dir);
    expect(err).toBe('');
    expect(code).toBe(0);
    expect(installs).toEqual([`npm install astro-lookbooklet@^${version}`]);
    expect(read(`${dir}/src/pages/style-guide.astro`)).toBe(
      read('../templates/astro/src/pages/style-guide.astro'),
    );
    expect(out).toBe(
      [
        `lookbooklet ${version}: an Astro site, with npm`,
        '',
        '  wrote  src/pages/style-guide.astro',
        `  ran    npm install astro-lookbooklet@^${version}`,
        '',
        'Then start the site and open /style-guide/',
        '',
        'Site designed already? A coding agent can write the guide from it:',
        SKILL,
        '',
      ].join('\n'),
    );
  });

  it('keeps a page that’s there already, and a kit that’s in package.json', async () => {
    const dir = site({
      'package.json': uses('astro', 'astro-lookbooklet'),
      'src/pages/style-guide.astro': 'mine',
    });
    const { code, out, installs } = await init(dir);
    expect(code).toBe(0);
    expect(installs).toEqual([]);
    expect(read(`${dir}/src/pages/style-guide.astro`)).toBe('mine');
    expect(out).toContain('  kept   src/pages/style-guide.astro  it’s there already');
    expect(out).toContain('  kept   astro-lookbooklet  it’s in package.json already');
  });
});

describe('a Starlight site', () => {
  it('gets the page with StarlightHead, and the plugin’s lines for its config', async () => {
    const dir = site({
      'package.json': uses('astro', '@astrojs/starlight'),
      'astro.config.ts': '',
    });
    const { code, out } = await init(dir);
    expect(code).toBe(0);
    expect(read(`${dir}/src/pages/style-guide.astro`)).toContain('<StarlightHead />');
    expect(out).toContain(`lookbooklet ${version}: a Starlight site, with npm`);
    expect(out).toContain(
      [
        'One change is left, in astro.config.ts:',
        '',
        '  │ import starlightLookbooklet from "astro-lookbooklet/starlight";',
        '  │',
        '  │ starlight({',
        '  │   plugins: [starlightLookbooklet()], // last in the list',
        '  │ })',
        '',
      ].join('\n'),
    );
  });

  it('prints lines that the guides have too', async () => {
    const guides = {
      starlight: '../../astro/docs/starlight.md',
      vitepress: '../../vitepress/README.md',
    };
    for (const [kind, guide] of Object.entries(guides)) {
      const lines = read(`../templates/${kind}/config-lines.txt`).trim().split('\n');
      expect(lines.length).toBeGreaterThan(2);
      for (const line of lines) expect(read(guide), line).toContain(line.split(' // ')[0]!.trim());
    }
    const { out } = await init(site({ 'package.json': uses('@astrojs/starlight') }));
    expect(out).toContain('in your Astro config:');
  });
});

describe('a VitePress site', () => {
  it('with no config, gets all four files and no change to make', async () => {
    const dir = site({ 'package.json': uses('vitepress'), '.vitepress/cache/x': '' });
    const { code, out, installs } = await init(dir);
    expect(code).toBe(0);
    expect(installs).toEqual([`npm install vitepress-lookbooklet@^${version}`]);
    for (const path of [
      '.vitepress/config.mts',
      '.vitepress/theme/index.ts',
      '.vitepress/theme/StyleGuidePage.vue',
      'style-guide.md',
    ]) {
      expect(read(`${dir}/${path}`)).toBe(read(`../templates/vitepress/${path}`));
      expect(out).toContain(`  wrote  ${path}\n`);
    }
    expect(out).not.toContain('One change is left');
    expect(out).toContain('If your config sets srcDir');
    expect(out).toContain('Then start the site and open /style-guide\n');
  });

  it('in docs/, with a config and a theme, keeps both and prints the plugin’s lines', async () => {
    const dir = site({
      'package.json': { ...uses('vitepress'), type: 'module' },
      'docs/.vitepress/config.ts': 'mine',
      'docs/.vitepress/theme/index.js': 'mine',
    });
    const { out } = await init(dir);
    expect(read(`${dir}/docs/.vitepress/config.ts`)).toBe('mine');
    expect(existsSync(join(dir, 'docs/.vitepress/config.mts'))).toBe(false);
    expect(existsSync(join(dir, 'docs/.vitepress/theme/index.ts'))).toBe(false);
    expect(existsSync(join(dir, 'docs/.vitepress/theme/StyleGuidePage.vue'))).toBe(true);
    expect(existsSync(join(dir, 'docs/style-guide.md'))).toBe(true);
    expect(out).toContain('One change is left, in docs/.vitepress/config.ts:');
    expect(out).toContain('  │ import lookbooklet from "vitepress-lookbooklet/plugin";');
    expect(out).toContain('  │   vite: { plugins: [lookbooklet()] },');
    expect(out).not.toContain('ES module');
  });

  it('says what an ES module needs, for a .ts config with no "type": "module"', async () => {
    const dir = site({ 'package.json': uses('vitepress'), '.vitepress/config.ts': '' });
    expect((await init(dir)).out).toContain('rename config.ts to config.mts');
    const mts = site({ 'package.json': uses('vitepress'), '.vitepress/config.mts': '' });
    expect((await init(mts)).out).not.toContain('ES module');
  });

  it('with no .vitepress folder yet, goes where the home page is', async () => {
    const dir = site({ 'package.json': uses('vitepress'), 'docs/index.md': '' });
    expect((await init(dir)).code).toBe(0);
    expect(existsSync(join(dir, 'docs/.vitepress/config.mts'))).toBe(true);
    expect(existsSync(join(dir, 'docs/style-guide.md'))).toBe(true);
  });

  it('takes --root for pages in another folder', async () => {
    const dir = site({ 'package.json': uses('vitepress'), 'site/home.md': '' });
    const stopped = await init(dir);
    expect(stopped.code).toBe(1);
    expect(stopped.err).toContain('--root <dir>');
    expect((await init(dir, ['init', '--root', 'site'])).code).toBe(0);
    expect(existsSync(join(dir, 'site/style-guide.md'))).toBe(true);
    expect(existsSync(join(dir, 'site/.vitepress/config.mts'))).toBe(true);
  });
});

describe('the templates', () => {
  it.each([
    ['astro', '../../astro/README.md'],
    ['vitepress', '../../vitepress/README.md'],
  ])('for %s are the README’s complete page', (kind, readme) => {
    const files = completePage(read(readme));
    expect(Object.keys(files)).not.toEqual([]);
    for (const [path, content] of Object.entries(files)) {
      expect(read(`../templates/${kind}/${path}`), path).toBe(content);
    }
  });
});

describe('stops', () => {
  it.each([
    ['no package.json', {}, 'There’s no package.json here'],
    ['none of the three', { 'package.json': uses('vite') }, 'no Astro, Starlight or VitePress'],
    ['both', { 'package.json': uses('astro', 'vitepress') }, 'both Astro and VitePress'],
    ['a broken package.json', { 'package.json': '{' }, 'isn’t valid JSON'],
  ])('with %s, and writes nothing', async (_name, files, message) => {
    const dir = site(files);
    const { code, out, err, installs } = await init(dir);
    expect(code).toBe(1);
    expect(out).toBe('');
    expect(err).toMatch(/^error /);
    expect(err).toContain(message);
    expect(installs).toEqual([]);
    expect(existsSync(join(dir, 'src'))).toBe(false);
  });

  it('takes a flag where it can’t tell', async () => {
    const dir = site({ 'package.json': uses('astro', 'vitepress') });
    expect((await init(dir, ['init', '--astro'])).code).toBe(0);
    expect(existsSync(join(dir, 'src/pages/style-guide.astro'))).toBe(true);
  });

  it.each([
    [['init', '--astro', '--vitepress'], 'Pass one of --astro, --vitepress, not 2.'],
    [['init', '--wrong'], '--wrong'],
    [['build'], 'There’s no command "build"'],
    [['init', 'here'], 'There’s no command "init here"'],
  ])('exits 2 for %j, with the help', async (args, message) => {
    const { code, out, err } = await init(site({ 'package.json': uses('astro') }), args);
    expect(code).toBe(2);
    expect(out).toBe('');
    expect(err).toContain(message);
    expect(err).toContain('Usage: lookbooklet init');
  });

  it('refuses --root on an Astro site', async () => {
    const { code, err } = await init(site({ 'package.json': uses('astro') }), [
      'init',
      '--root',
      'docs',
    ]);
    expect(code).toBe(1);
    expect(err).toContain('--root is for a VitePress site');
  });
});

describe('the package manager', () => {
  it.each([
    ['pnpm-lock.yaml', 'pnpm add'],
    ['yarn.lock', 'yarn add'],
    ['bun.lock', 'bun add'],
    ['bun.lockb', 'bun add'],
    ['package-lock.json', 'npm install'],
  ])('is found from %s', async (lockfile, command) => {
    const dir = site({ 'package.json': uses('astro'), [lockfile]: '' });
    // The lockfile wins over the manager that ran the command.
    const { installs } = await init(dir, ['init'], {
      env: { npm_config_user_agent: 'npm/11.0.0' },
    });
    expect(installs).toEqual([`${command} astro-lookbooklet@^${version}`]);
  });

  it('is found from a lockfile above the site, as in a monorepo', async () => {
    const dir = site({ 'pnpm-lock.yaml': '', 'sites/docs/package.json': uses('astro') });
    const { installs } = await init(join(dir, 'sites/docs'));
    expect(installs).toEqual([`pnpm add astro-lookbooklet@^${version}`]);
  });

  it('with no lockfile, is the one that ran the command', async () => {
    const dir = site({ 'package.json': uses('astro') });
    const { installs } = await init(dir, ['init'], {
      env: { npm_config_user_agent: 'pnpm/10.26.1 npm/? node/v26.5.0 darwin arm64' },
    });
    expect(installs).toEqual([`pnpm add astro-lookbooklet@^${version}`]);
  });

  it('isn’t run with --no-install, and the command is printed', async () => {
    const dir = site({ 'package.json': uses('astro') });
    const { code, out, installs } = await init(dir, ['init', '--no-install']);
    expect(code).toBe(0);
    expect(installs).toEqual([]);
    expect(out).toContain(`Install the kit:\n\n  │ npm install astro-lookbooklet@^${version}\n`);
    expect(existsSync(join(dir, 'src/pages/style-guide.astro'))).toBe(true);
  });

  it('that fails leaves the files, prints the command and exits 1', async () => {
    const dir = site({ 'package.json': uses('astro') });
    const { code, out, err } = await init(dir, ['init'], { exit: 1 });
    expect(code).toBe(1);
    expect(err).toContain('error The install failed.');
    expect(out).toContain(`  │ npm install astro-lookbooklet@^${version}`);
    expect(out).not.toContain('  ran ');
    expect(out).not.toContain(SKILL);
    expect(existsSync(join(dir, 'src/pages/style-guide.astro'))).toBe(true);
  });
});

describe('--dry-run', () => {
  it('says what it would do, and does nothing', async () => {
    const dir = site({ 'package.json': uses('@astrojs/starlight') });
    const { code, out, installs } = await init(dir, ['init', '--dry-run']);
    expect(code).toBe(0);
    expect(installs).toEqual([]);
    expect(existsSync(join(dir, 'src'))).toBe(false);
    expect(out).toContain('  would write  src/pages/style-guide.astro');
    expect(out).toContain(`  would run    npm install astro-lookbooklet@^${version}`);
    expect(out).toContain('One change is left');
  });
});

describe('help and version', () => {
  it.each([[[]], [['--help']], [['-h']], [['init', '--help']]])(
    'prints the help for %j',
    async (args) => {
      const { code, out, err } = await init(site(), args);
      expect(code).toBe(0);
      expect(err).toBe('');
      expect(out).toMatch(/^Usage: lookbooklet init/);
    },
  );

  it('says where the skill is, at a heading that the README has', async () => {
    expect((await init(site(), ['--help'])).out).toContain(SKILL);
    expect(read('../../../README.md')).toContain('\n## Let an agent build it\n');
  });

  it('prints the version', async () => {
    expect((await init(site(), ['--version'])).out).toBe(`${version}\n`);
  });
});

describe('color', () => {
  // eslint-disable-next-line no-control-regex
  const CODES = /\u001B\[[\d;]*m/g;
  const files = () => ({
    'package.json': uses('vitepress'),
    'docs/.vitepress/config.ts': '',
    'docs/style-guide.md': 'mine',
  });

  it('adds only escape codes: the words are the same with it off', async () => {
    const plain = await init(site(files()));
    expect(plain.out).not.toMatch(CODES);
    for (const color of ['basic', 'full'] as const) {
      const colored = await init(site(files()), ['init'], { color });
      expect(colored.out).toMatch(CODES);
      expect(colored.out.replace(CODES, '')).toBe(plain.out);
    }
  });

  it('gives the name the logo’s purple only in 24-bit color', async () => {
    const full = await init(site(files()), ['init'], { color: 'full' });
    const basic = await init(site(files()), ['init'], { color: 'basic' });
    expect(full.out).toContain('\u001B[38;2;');
    expect(basic.out).not.toContain('\u001B[38;2;');
  });

  it('colors an error too', async () => {
    const { err } = await init(site(), ['init'], { color: 'basic' });
    expect(err).toMatch(CODES);
    expect(err.replace(CODES, '')).toContain('error There’s no package.json here');
  });

  it.each([
    [{ isTTY: true }, {}, 'basic'],
    [{ isTTY: true }, { COLORTERM: 'truecolor' }, 'full'],
    [{ isTTY: false }, { COLORTERM: 'truecolor' }, 'off'],
    [{}, {}, 'off'],
    [{ isTTY: true }, { NO_COLOR: '1' }, 'off'],
    [{ isTTY: true }, { TERM: 'dumb' }, 'off'],
    [{ isTTY: false }, { FORCE_COLOR: '1' }, 'basic'],
    [{ isTTY: true }, { FORCE_COLOR: '0' }, 'off'],
    [{ isTTY: false }, { FORCE_COLOR: '1', NO_COLOR: '1' }, 'basic'],
  ] as const)('for a stream %j with %j is %s', (stream, env, color) => {
    expect(colorFor(stream, env)).toBe(color);
  });
});
