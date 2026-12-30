// Builds four of the sites in examples/ into this one, under /examples/. It runs after `astro build`,
// which empties dist/, and whose search takes in every page that's there.
import { spawn } from 'node:child_process';
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, parse, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** @type {{ name: string, from: string, tool: 'astro' | 'vitepress' }[]} */
export const DEMOS = [
  { name: 'astro', from: 'basic', tool: 'astro' },
  { name: 'starlight', from: 'starlight', tool: 'astro' },
  { name: 'vitepress', from: 'vitepress', tool: 'vitepress' },
  { name: 'one-theme', from: 'one-theme', tool: 'astro' },
];

/**
 * The examples' pages that are only for the browser tests, and the files with the same names. An Astro
 * demo is built with them, and its built pages are left behind. So a sitemap or a search index of its
 * own would still name them, and the demos have neither.
 */
const LEFT_OUT = ['stress', 'minimal', 'props', 'nested', 'test'];

/** @param {string} path A page or a file in an example, such as `stress/index.md` or `stress.css`. */
export const isLeftOut = (path) => LEFT_OUT.includes(parse(path.split(/[\\/]/)[0] ?? '').name);

const NO_INDEX = '<meta name="robots" content="noindex">';

/**
 * Tells search engines to leave a page out, because the demos are of made-up sites.
 *
 * @param {string} html
 */
function withNoIndex(html) {
  const changed = html.replace(/<head(?:\s[^>]*)?>/, (head) => head + NO_INDEX);
  if (changed === html) throw new Error('The page has no <head>.');
  return changed;
}

/**
 * Runs a build in the example's folder, and shows what it says only if it fails: four at once would mix.
 *
 * @param {string} cwd
 * @param {string} command
 * @param {string[]} args
 * @returns {Promise<void>}
 */
const run = (cwd, command, args) =>
  new Promise((done, fail) => {
    const child = spawn(command, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (chunk) => (output += chunk));
    }
    child.on('error', fail);
    child.on('close', (code) =>
      code === 0 ? done() : fail(new Error(`The build in ${cwd} failed.\n${output}`)),
    );
  });

const root = join(import.meta.dirname, '../..');

/**
 * @param {(typeof DEMOS)[number]} demo
 * @param {string} temporary Not the example's own dist/, which the browser tests build and serve.
 */
async function buildDemo({ name, from, tool }, temporary) {
  const example = join(root, 'examples', from);
  const base = `/examples/${name}/`;
  const built = join(temporary, name);
  if (tool === 'astro') {
    await run(example, 'pnpm', ['exec', 'astro', 'build', '--base', base, '--outDir', built]);
  } else {
    const script = fileURLToPath(new URL('./build-vitepress.mjs', import.meta.url));
    await run(example, process.execPath, [script, base, built]);
  }

  const target = join(root, 'docs-site/dist', base);
  await rm(target, { recursive: true, force: true });
  await cp(built, target, {
    recursive: true,
    filter: (source) => !isLeftOut(relative(built, source)),
  });
  for (const file of await readdir(target, { recursive: true })) {
    if (!file.endsWith('.html')) continue;
    const path = join(target, file);
    await writeFile(path, withNoIndex(await readFile(path, 'utf8')));
  }
}

async function buildDemos() {
  const temporary = await mkdtemp(join(tmpdir(), 'lookbooklet-demos-'));
  try {
    // All of them, even if one fails, so that none still writes to the folder as it's deleted.
    const results = await Promise.allSettled(DEMOS.map((demo) => buildDemo(demo, temporary)));
    const errors = results.flatMap((result) => (result.status === 'rejected' ? result.reason : []));
    if (errors.length > 0) throw new AggregateError(errors, 'A demo failed to build.');
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
  console.log(`Built the demos: ${DEMOS.map(({ name }) => `/examples/${name}/`).join(', ')}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await buildDemos();
