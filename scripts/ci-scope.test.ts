// @vitest-environment node
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isRelease, outputs, scope } from './ci-scope.mjs';

const root = new URL('..', import.meta.url);
const pr = (...paths: string[]) => scope(paths);

const EVERYTHING = { test: true, e2e: true, site: true };
const NOT_THE_SITE = { test: true, e2e: true, site: false };
const NO_BROWSER = { test: true, e2e: false, site: true };
const ONLY_THE_SITE = { test: false, e2e: false, site: true };
const RELEASE = { test: true, e2e: false, site: false };
const QUALITY_ONLY = { test: false, e2e: false, site: false };

it('runs everything for a path that it does not recognize', () => {
  for (const path of [
    'pnpm-lock.yaml',
    'package.json',
    'pnpm-workspace.yaml',
    'playwright.config.ts',
    'vitest.config.ts',
    'tsconfig.json',
    '.nvmrc',
    '_typos.toml',
    '.github/workflows/ci.yml',
    '.github/workflows/release.yml',
    '.github/actions/setup/action.yml',
    '.github/dependabot.yml',
    'scripts/ci-scope.mjs',
    'scripts/packed-install.mjs',
    // Both packages have it, through a link.
    'core/kit.css',
    'core/app.test.ts',
    'packages/astro/src/StyleGuide.astro',
    'packages/astro/package.json',
    'packages/vitepress/src/StyleGuide.vue',
    'packages/vitepress/e2e/panels.spec.ts',
    // The browser tests build the examples, and the packed install copies them.
    'examples/basic/src/pages/style-guide.astro',
    'examples/vitepress/style-guide.md',
    'examples/starlight/README.md',
    'packages/a-new-package/src/index.ts',
    'a-new-folder/README.md',
    // Markdown in a package, but not its README or a guide.
    'packages/astro/src/notes.md',
    'packages/astro/CHANGELOG.md',
    // Not docs-site/, or a file that wrangler reads.
    'docs-site-2/package.json',
    'examples/basic/wrangler.jsonc',
    // How Git prints a path with a character outside ASCII.
    '"logo/caf\\303\\251.svg"',
  ]) {
    expect(pr(path), path).toEqual(EVERYTHING);
    expect(pr('README.md', path), `README.md and ${path}`).toEqual(EVERYTHING);
    expect(pr('packages/lookbooklet/src/cli.js', path), `the command and ${path}`).toEqual(
      EVERYTHING,
    );
  }
});

it('runs everything for no paths at all', () => {
  expect(pr()).toEqual(EVERYTHING);
  expect(pr('', ' ')).toEqual(EVERYTHING);
});

it('needs only quality for text about the repository', () => {
  expect(pr('CONTRIBUTING.md', 'AGENTS.md', 'LICENSE', 'THIRD-PARTY-LICENSES')).toEqual(
    QUALITY_ONLY,
  );
});

it('runs only the site’s checks for the site, its deploy and the logo', () => {
  for (const path of [
    'docs-site/src/content/docs/index.mdx',
    'docs-site/package.json',
    // Its tests run with its own checks, not only in `test`.
    'docs-site/test/transform.test.ts',
    'docs-site/e2e/home.spec.ts',
    'docs-site/public/_headers',
    'wrangler.jsonc',
    'logo/lockup.svg',
    'logo/icon-16.svg',
  ]) {
    expect(pr(path), path).toEqual(ONLY_THE_SITE);
    expect(pr('LICENSE', path), `LICENSE and ${path}`).toEqual(ONLY_THE_SITE);
    expect(pr('packages/astro/docs/themes.md', path), `a guide and ${path}`).toEqual(NO_BROWSER);
    expect(pr('e2e/parity.spec.ts', path), `the browser tests and ${path}`).toEqual(EVERYTHING);
  }
});

it('leaves the site out for what it doesn’t read', () => {
  for (const path of [
    // The parity tests compare the two packages, so either one needs all of the browser tests.
    'e2e/parity.spec.ts',
    // Not among the site's demos.
    'examples/vitepress-2/package.json',
    'examples/vitepress-one-theme/style-guide.md',
  ]) {
    expect(pr(path), path).toEqual(NOT_THE_SITE);
    expect(pr('LICENSE', path), `LICENSE and ${path}`).toEqual(NOT_THE_SITE);
    expect(pr('core/kit.css', path), `core/ and ${path}`).toEqual(EVERYTHING);
  }
  expect(pr('.claude-plugin/plugin.json')).toEqual({ test: true, e2e: false, site: false });
});

it('runs the tests, but no browser, for a README, and a package’s guides and licenses', () => {
  for (const path of [
    // The command's tests look for the heading that it links to, and docs-site/test/home-copy.test.ts
    // compares its commands with the site's.
    'README.md',
    // scripts/readme-page.test.ts and the command's tests read its sample page.
    'packages/vitepress/README.md',
    'packages/astro/README.md',
    // The command's tests read its lines.
    'packages/astro/docs/starlight.md',
    'packages/vitepress/docs/limits.md',
    'packages/astro/LICENSE',
    'packages/vitepress/THIRD-PARTY-LICENSES',
  ]) {
    expect(pr(path), path).toEqual(NO_BROWSER);
    expect(pr('LICENSE', 'logo/mark.svg', path), `the logo and ${path}`).toEqual(NO_BROWSER);
  }
});

it('runs the tests, but no browser, for the command', () => {
  expect(
    pr(
      'packages/lookbooklet/src/cli.js',
      'packages/lookbooklet/src/init.test.ts',
      'packages/lookbooklet/templates/vitepress/style-guide.md',
      'packages/lookbooklet/package.json',
      'packages/lookbooklet/README.md',
    ),
  ).toEqual(NO_BROWSER);
});

it('runs the tests, but no browser, for the skills', () => {
  expect(pr('skills/style-guide/SKILL.md', '.claude-plugin/plugin.json', 'README.md')).toEqual(
    NO_BROWSER,
  );
});

it('runs everything on main, whatever changed, but for a release', () => {
  for (const paths of [['LICENSE'], ['packages/astro/docs/themes.md'], ['core/kit.css'], []]) {
    expect(scope(paths, { main: true }), paths.join()).toEqual(EVERYTHING);
  }
});

describe('a release', () => {
  const MANIFESTS = ['astro', 'lookbooklet', 'vitepress'].map(
    (dir) => `packages/${dir}/package.json`,
  );
  const read = (path: string) => readFileSync(new URL(path, root), 'utf-8');
  const bumped = (text: string) => text.replace(/^( {2}"version": ").*(",)$/m, '$1987.6.5$2');
  /** The packages as they are, and after `change`. */
  const release = (change: (text: string, path: string) => string, paths = MANIFESTS) =>
    isRelease(paths, (path) => ({ before: read(path), after: change(read(path), path) }));

  it('is a new version in the packages, and nothing else', () => {
    expect(release(bumped)).toBe(true);
    expect(release(bumped, ['', ...MANIFESTS, ' '])).toBe(true);
  });

  it('is nothing with another change in a package.json', () => {
    for (const [from, to] of [
      ['"license": "', '"license": "x'],
      ['"name": "', '"name": "x'],
      ['  "type"', '   "type"'],
    ] as const) {
      const also = (text: string) => text.replace(from, to);
      expect(also(read(MANIFESTS[0]!)), from).not.toBe(read(MANIFESTS[0]!));
      expect(
        release((text) => also(bumped(text))),
        from,
      ).toBe(false);
      const inOne = (text: string, path: string) =>
        path === MANIFESTS[0] ? also(bumped(text)) : bumped(text);
      expect(release(inOne), `${from} in one`).toBe(false);
    }
  });

  it('is nothing with the version as it was, a package that is new or gone, or a prerelease', () => {
    expect(release((text) => text)).toBe(false);
    expect(release((text, path) => (path === MANIFESTS[0] ? text : bumped(text)))).toBe(false);
    expect(release(() => '')).toBe(false);
    expect(isRelease(MANIFESTS, (path) => ({ before: '', after: read(path) }))).toBe(false);
    expect(release((text) => bumped(text).replace('987.6.5', '987.6.5-beta.1'))).toBe(false);
  });

  it('is nothing with any other file, or none', () => {
    for (const path of ['README.md', 'package.json', 'docs-site/package.json', 'core/kit.css']) {
      expect(
        isRelease([...MANIFESTS, path], () => ({ before: 'a', after: 'b' })),
        path,
      ).toBe(false);
    }
    expect(release(bumped, [])).toBe(false);
  });

  it('runs the tests, but no browser, on a pull request and on main', () => {
    expect(scope(MANIFESTS, { release: true })).toEqual(RELEASE);
    expect(scope(MANIFESTS, { main: true, release: true })).toEqual(RELEASE);
    expect(pr(...MANIFESTS)).toEqual(EVERYTHING);
  });

  it('is told from the last commit', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lookbooklet-scope-'));
    // Not the repository or the settings of whoever runs this, such as a Git hook.
    const env = {
      PATH: process.env['PATH'],
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_SYSTEM: '/dev/null',
    };
    const git = (...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@example.com', ...args], {
        cwd: dir,
        env,
        encoding: 'utf-8',
      });
    const commit = (change: (text: string) => string) => {
      for (const path of MANIFESTS) {
        mkdirSync(join(dir, path, '..'), { recursive: true });
        writeFileSync(join(dir, path), change(read(path)));
      }
      git('add', '.');
      git('commit', '-qm', 'x');
    };
    const script = fileURLToPath(new URL('./ci-scope.mjs', import.meta.url));
    const run = (...args: string[]) =>
      execFileSync('node', [script, ...args], {
        cwd: dir,
        env,
        input: git('diff', '--name-only', 'HEAD^1', 'HEAD'),
        encoding: 'utf-8',
      }).trim();
    try {
      git('init', '-q');
      commit((text) => text);
      commit(bumped);
      expect(run()).toBe(outputs(RELEASE));
      expect(run('--main')).toBe(outputs(RELEASE));
      commit((text) => bumped(text).replace('"license": "', '"license": "x'));
      expect(run()).toBe(outputs(EVERYTHING));
      expect(run('--main')).toBe(outputs(EVERYTHING));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

it('takes a moved file under both its paths', () => {
  expect(pr('README.md', 'packages/astro/src/README.md')).toEqual(EVERYTHING);
});

// A rule about a path that is gone would skip nothing, and nobody would notice.
it('names only files and folders that exist', () => {
  for (const path of [
    'README.md',
    'CONTRIBUTING.md',
    'LICENSE',
    'THIRD-PARTY-LICENSES',
    'logo',
    'packages/lookbooklet',
    'skills',
    '.claude-plugin',
    'docs-site',
    'wrangler.jsonc',
    'e2e',
    'examples/vitepress-2',
    'examples/vitepress-one-theme',
    'packages/astro/README.md',
    'packages/astro/docs',
    'packages/vitepress/docs',
  ]) {
    expect(existsSync(new URL(path, root)), path).toBe(true);
  }
});

// The rule for the command holds only while no example uses it.
it('finds no example that depends on the command', () => {
  const examples = readdirSync(new URL('examples', root), { withFileTypes: true }).filter((entry) =>
    entry.isDirectory(),
  );
  expect(examples).not.toEqual([]);
  for (const { name } of examples) {
    const manifest = readFileSync(new URL(`examples/${name}/package.json`, root), 'utf-8');
    expect(manifest, name).not.toMatch(/"lookbooklet"/);
  }
});

it('writes the lines that ci.yml reads', () => {
  expect(outputs(QUALITY_ONLY)).toBe('test=false\ne2e=false\nsite=false');
  const script = fileURLToPath(new URL('./ci-scope.mjs', import.meta.url));
  const run = (input: string, ...args: string[]) =>
    execFileSync('node', [script, ...args], { input }).toString();
  expect(run('CONTRIBUTING.md\nLICENSE\n')).toBe('test=false\ne2e=false\nsite=false\n');
  expect(run('LICENSE\nlogo/mark.svg\n')).toBe('test=false\ne2e=false\nsite=true\n');
  expect(run('README.md\n')).toBe('test=true\ne2e=false\nsite=true\n');
  expect(run('packages/vitepress/README.md\n')).toBe('test=true\ne2e=false\nsite=true\n');
  expect(run('LICENSE\n', '--main')).toBe('test=true\ne2e=true\nsite=true\n');
  expect(run('')).toBe('test=true\ne2e=true\nsite=true\n');
});
