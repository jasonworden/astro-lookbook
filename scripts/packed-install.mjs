// Installs each packed package into a copy of its examples, outside this workspace, and builds them.
// A workspace link would hide a file missing from `files`, or a dependency that isn't declared. The
// `lookbooklet init` is run from its tarball in a new site of each kind, and each is built. Its
// files are the READMEs' "complete page", so that stays true too.
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = fileURLToPath(new URL('..', import.meta.url));
const dir = await mkdtemp(join(tmpdir(), 'lookbooklet-packed-'));

/** Each example: the package that it uses, and its built style guide. */
const examples = {
  basic: { uses: 'astro-lookbooklet', page: 'dist/style-guide/index.html' },
  starlight: { uses: 'astro-lookbooklet', page: 'dist/style-guide/index.html' },
  vitepress: { uses: 'vitepress-lookbooklet', page: '.vitepress/dist/style-guide/index.html' },
  'vitepress-2': { uses: 'vitepress-lookbooklet', page: '.vitepress/dist/style-guide/index.html' },
};

/** The first version of a package that the Astro kit's `peerDependencies` allow. */
async function oldest(name) {
  const { peerDependencies } = JSON.parse(
    await readFile(join(root, 'packages/astro/package.json'), 'utf-8'),
  );
  const [version] = /\d+\.\d+\.\d+/.exec(peerDependencies[name]);
  return version;
}

/** The Astro examples again, on the oldest Astro and Starlight that the package allows. */
const oldestExamples = {
  'basic, oldest Astro': { ...examples.basic, folder: 'basic', oldest: ['astro'] },
  'starlight, oldest Astro and Starlight': {
    ...examples.starlight,
    folder: 'starlight',
    oldest: ['astro', '@astrojs/starlight'],
  },
};

/** Each package's folder. */
const packages = {
  'astro-lookbooklet': 'packages/astro',
  'vitepress-lookbooklet': 'packages/vitepress',
  lookbooklet: 'packages/lookbooklet',
};

async function pack(folder) {
  const into = join(dir, 'tarballs', folder);
  await run('pnpm', ['pack', '--pack-destination', into], { cwd: join(root, folder) });
  return join(
    into,
    (await readdir(into)).find((file) => file.endsWith('.tgz')),
  );
}

const npmInstall = (site) => run('npm', ['install', '--no-audit', '--no-fund'], { cwd: site });

/** Builds a site, and checks that its style guide is in `page`. */
async function build(name, site, page) {
  await run('npm', ['run', 'build'], { cwd: site });
  const html = await readFile(join(site, page), 'utf-8');
  if (!html.includes('class="sg-app')) throw new Error(`${name}: no style guide in ${page}`);
  console.log(`${name}: installs from the tarball and builds`);
}

async function example(tarballs, [name, { uses, page, folder = name, oldest: older = [] }]) {
  const site = join(dir, name.replaceAll(/[ ,]+/g, '-'));
  await cp(join(root, 'examples', folder), site, {
    recursive: true,
    // The example for VitePress 2 has links to parts of the other one's theme.
    dereference: true,
    filter: (path) => !/[\\/](node_modules|dist|cache|\.temp|\.astro|e2e)$/.test(path),
  });
  const manifest = JSON.parse(await readFile(join(site, 'package.json'), 'utf-8'));
  const field = manifest.devDependencies?.[uses] ? 'devDependencies' : 'dependencies';
  manifest[field] = { ...manifest[field], [uses]: `file:${tarballs[uses]}` };
  for (const each of older) manifest.dependencies[each] = await oldest(each);
  await writeFile(join(site, 'package.json'), JSON.stringify(manifest));
  const isVitePress = uses === 'vitepress-lookbooklet';
  if (isVitePress) await addThemeCss(site);
  await npmInstall(site);
  await build(name, site, page);
  if (isVitePress) await checkThemeCss(name, site);
}

/** Imports the package's optional stylesheet in a site's theme, as its README says to. */
async function addThemeCss(site) {
  const theme = join(site, '.vitepress/theme/index.ts');
  const source = await readFile(theme, 'utf-8');
  await writeFile(theme, `import 'vitepress-lookbooklet/theme.css';\n${source}`);
}

async function checkThemeCss(name, site) {
  const assets = join(site, '.vitepress/dist/assets');
  const sheets = (await readdir(assets)).filter((file) => file.endsWith('.css'));
  const css = await Promise.all(sheets.map((file) => readFile(join(assets, file), 'utf-8')));
  // A rule of theme.css that the kit's own stylesheet doesn't have.
  if (!/--sg-accent:\s*var\(--vp-c-brand-1\)/.test(css.join(''))) {
    throw new Error(`${name}: theme.css isn’t in the built CSS`);
  }
  console.log(`${name}: theme.css reaches the built CSS`);
}

/**
 * Checks a site's types with Vue's standard tsconfig. The package ships as TypeScript source, so a site
 * checks the kit's files too, with its own settings. `pnpm check` uses this repository's.
 */
async function typeCheck(name, site) {
  const tsconfig = {
    extends: '@vue/tsconfig/tsconfig.dom.json',
    // A folder that starts with a dot has to be named.
    include: ['.vitepress/**/*.ts', '.vitepress/**/*.mts', '.vitepress/**/*.vue'],
  };
  await writeFile(join(site, 'tsconfig.json'), JSON.stringify(tsconfig));
  await run('npx', ['--no-install', 'vue-tsc', '--noEmit'], { cwd: site });
  console.log(`${name}: passes a type check with Vue’s tsconfig`);
}

/** This repository's own version of a dependency. */
async function versionOf(manifest, name) {
  const { dependencies, devDependencies } = JSON.parse(
    await readFile(join(root, manifest, 'package.json'), 'utf-8'),
  );
  return { ...dependencies, ...devDependencies }[name];
}

/** A new VitePress site, with the version of VitePress that one of this repository's packages has. */
const vitepress = async (manifest) => ({
  kit: 'vitepress-lookbooklet',
  dependencies: {
    vitepress: await versionOf(manifest, 'vitepress'),
    vue: await versionOf(packages['vitepress-lookbooklet'], 'vue'),
  },
  devDependencies: {
    '@vue/tsconfig': '^0.9.1',
    typescript: await versionOf('.', 'typescript'),
    'vue-tsc': await versionOf('.', 'vue-tsc'),
  },
  build: 'vitepress build',
  page: '.vitepress/dist/style-guide.html',
  files: { 'index.md': '# Home\n' },
});

/**
 * Each kind of site, before `init`: its dependencies, the files that it starts with, and its built
 * style guide. `init` doesn't change a config, so the Starlight site has the plugin already. The
 * VitePress sites have no config, so that `init` writes the README's.
 */
const newSites = {
  Astro: async () => ({
    kit: 'astro-lookbooklet',
    dependencies: { astro: await versionOf('.', 'astro') },
    build: 'astro build',
    page: 'dist/style-guide/index.html',
    files: {},
  }),
  Starlight: async () => ({
    kit: 'astro-lookbooklet',
    dependencies: {
      astro: await versionOf('.', 'astro'),
      '@astrojs/starlight': await versionOf('packages/astro', '@astrojs/starlight'),
    },
    build: 'astro build',
    page: 'dist/style-guide/index.html',
    files: {
      'astro.config.mjs': [
        "import starlight from '@astrojs/starlight';",
        "import { defineConfig } from 'astro/config';",
        "import starlightLookbooklet from 'astro-lookbooklet/starlight';",
        '',
        'export default defineConfig({',
        "  integrations: [starlight({ title: 'Docs', plugins: [starlightLookbooklet()] })],",
        '});',
      ].join('\n'),
      'src/content.config.ts': await readFile(
        join(root, 'examples/starlight/src/content.config.ts'),
        'utf-8',
      ),
      'src/content/docs/index.md': '---\ntitle: Docs\n---\n\nHello.\n',
    },
  }),
  VitePress: () => vitepress(packages['vitepress-lookbooklet']),
  'VitePress 2': () => vitepress('examples/vitepress-2'),
};

/** A new site of one kind, which `lookbooklet init` then sets up, from the tarballs. */
async function init(tarballs, [kind, describe]) {
  const name = `init, ${kind}`;
  const site = join(dir, `init-${kind.toLowerCase().replace(' ', '-')}`);
  const { kit, dependencies, devDependencies, build: script, page, files } = await describe();
  files['package.json'] = JSON.stringify({
    private: true,
    type: 'module',
    scripts: { build: script },
    // The kit is here already, so `init` has nothing to install: its own version isn't on npm
    // until it's released.
    dependencies: { ...dependencies, [kit]: `file:${tarballs[kit]}` },
    devDependencies: { ...devDependencies, lookbooklet: `file:${tarballs.lookbooklet}` },
  });
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(site, path)), { recursive: true });
    await writeFile(join(site, path), content);
  }
  await npmInstall(site);
  const { stdout } = await run('npx', ['--no-install', 'lookbooklet', 'init'], { cwd: site });
  if (
    !stdout.includes(`lookbooklet`) ||
    !stdout.includes(`with npm`) ||
    stdout.includes('  ran ')
  ) {
    throw new Error(`${name}: unexpected output:\n${stdout}`);
  }
  await build(name, site, page);
  if (kit === 'vitepress-lookbooklet') await typeCheck(name, site);
}

try {
  const tarballs = Object.fromEntries(
    await Promise.all(
      Object.entries(packages).map(async ([name, folder]) => [name, await pack(folder)]),
    ),
  );
  const results = await Promise.allSettled([
    ...Object.entries({ ...examples, ...oldestExamples }).map((entry) => example(tarballs, entry)),
    ...Object.entries(newSites).map((entry) => init(tarballs, entry)),
  ]);
  for (const { reason } of results) {
    if (!reason) continue;
    console.error(reason.message, reason.stdout ?? '', reason.stderr ?? '');
    process.exitCode = 1;
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
