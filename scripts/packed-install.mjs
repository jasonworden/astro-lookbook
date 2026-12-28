// Installs each packed package into a copy of its examples, outside this workspace, and builds them.
// A workspace link would hide a file missing from `files`, or a dependency that isn't declared. The
// "complete page" of the VitePress README is built here too, so that it stays true.
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { completePage } from './readme-page.mjs';

const run = promisify(execFile);
const root = fileURLToPath(new URL('..', import.meta.url));
const dir = await mkdtemp(join(tmpdir(), 'lookbooklet-packed-'));

/** Each example: the package that it uses, and its built style guide. */
const examples = {
  basic: { uses: 'astro-lookbooklet', page: 'dist/style-guide/index.html' },
  starlight: { uses: 'astro-lookbooklet', page: 'dist/style-guide/index.html' },
  vitepress: { uses: 'vitepress-lookbooklet', page: '.vitepress/dist/style-guide/index.html' },
};

/** Each package's folder. */
const packages = {
  'astro-lookbooklet': 'packages/astro',
  'vitepress-lookbooklet': 'packages/vitepress',
};

async function pack(folder) {
  const into = join(dir, 'tarballs', folder);
  await run('pnpm', ['pack', '--pack-destination', into], { cwd: join(root, folder) });
  return join(
    into,
    (await readdir(into)).find((file) => file.endsWith('.tgz')),
  );
}

/** Installs a site's dependencies, builds it, and checks that its style guide is in `page`. */
async function install(name, site, page) {
  await run('npm', ['install', '--no-audit', '--no-fund'], { cwd: site });
  await run('npm', ['run', 'build'], { cwd: site });
  const html = await readFile(join(site, page), 'utf-8');
  if (!html.includes('class="sg-app')) throw new Error(`${name}: no style guide in ${page}`);
  console.log(`${name}: installs from the tarball and builds`);
}

async function example(tarballs, [name, { uses, page }]) {
  const site = join(dir, name);
  await cp(join(root, 'examples', name), site, {
    recursive: true,
    filter: (path) => !/[\\/](node_modules|dist|cache|\.temp|\.astro|e2e)$/.test(path),
  });
  const manifest = JSON.parse(await readFile(join(site, 'package.json'), 'utf-8'));
  const field = manifest.devDependencies?.[uses] ? 'devDependencies' : 'dependencies';
  manifest[field] = { ...manifest[field], [uses]: `file:${tarballs[uses]}` };
  await writeFile(join(site, 'package.json'), JSON.stringify(manifest));
  if (name === 'vitepress') await addThemeCss(site);
  await install(name, site, page);
  if (name === 'vitepress') await checkThemeCss(site);
}

/** Imports the package's optional stylesheet in a site's theme, as its README says to. */
async function addThemeCss(site) {
  const theme = join(site, '.vitepress/theme/index.ts');
  const source = await readFile(theme, 'utf-8');
  await writeFile(theme, `import 'vitepress-lookbooklet/theme.css';\n${source}`);
}

async function checkThemeCss(site) {
  const assets = join(site, '.vitepress/dist/assets');
  const sheets = (await readdir(assets)).filter((file) => file.endsWith('.css'));
  const css = await Promise.all(sheets.map((file) => readFile(join(assets, file), 'utf-8')));
  // A rule of theme.css that the kit's own stylesheet doesn't have.
  if (!/--sg-accent:\s*var\(--vp-c-brand-1\)/.test(css.join(''))) {
    throw new Error('vitepress: theme.css isn’t in the built CSS');
  }
  console.log('vitepress: theme.css reaches the built CSS');
}

/**
 * Checks a site's types with Vue's standard tsconfig. The package ships as TypeScript source, so a site
 * checks the kit's files too, with its own settings. `pnpm check` uses this repository's.
 */
async function typeCheck(site) {
  const tsconfig = {
    extends: '@vue/tsconfig/tsconfig.dom.json',
    // A folder that starts with a dot has to be named.
    include: ['.vitepress/**/*.ts', '.vitepress/**/*.mts', '.vitepress/**/*.vue'],
  };
  await writeFile(join(site, 'tsconfig.json'), JSON.stringify(tsconfig));
  await run('npx', ['--no-install', 'vue-tsc', '--noEmit'], { cwd: site });
  console.log('the README’s page: passes a type check with Vue’s tsconfig');
}

/** A new site with the README's files, and the versions of VitePress and Vue that the package asks for. */
async function readmePage(tarballs) {
  const site = join(dir, 'readme');
  const folder = join(root, packages['vitepress-lookbooklet']);
  const files = completePage(await readFile(join(folder, 'README.md'), 'utf-8'));
  const { peerDependencies } = JSON.parse(await readFile(join(folder, 'package.json'), 'utf-8'));
  const { devDependencies } = JSON.parse(await readFile(join(root, 'package.json'), 'utf-8'));
  files['package.json'] = JSON.stringify({
    private: true,
    type: 'module',
    scripts: { build: 'vitepress build' },
    dependencies: {
      ...peerDependencies,
      'vitepress-lookbooklet': `file:${tarballs['vitepress-lookbooklet']}`,
    },
    devDependencies: {
      '@vue/tsconfig': '^0.9.1',
      typescript: devDependencies.typescript,
      'vue-tsc': devDependencies['vue-tsc'],
    },
  });
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(site, path)), { recursive: true });
    await writeFile(join(site, path), content);
  }
  await install('the README’s page', site, '.vitepress/dist/style-guide.html');
  await typeCheck(site);
}

try {
  const tarballs = Object.fromEntries(
    await Promise.all(
      Object.entries(packages).map(async ([name, folder]) => [name, await pack(folder)]),
    ),
  );
  const results = await Promise.allSettled([
    ...Object.entries(examples).map((entry) => example(tarballs, entry)),
    readmePage(tarballs),
  ]);
  for (const { reason } of results) {
    if (!reason) continue;
    console.error(reason.message, reason.stdout ?? '', reason.stderr ?? '');
    process.exitCode = 1;
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
