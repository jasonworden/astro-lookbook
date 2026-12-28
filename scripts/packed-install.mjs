// Installs the packed package into a copy of each example, outside this workspace, and builds it.
// A workspace link would hide a file missing from `files`, or a dependency that isn't declared.
import { execFile } from 'node:child_process';
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = fileURLToPath(new URL('..', import.meta.url));
const dir = await mkdtemp(join(tmpdir(), 'astro-lookbook-'));

const pages = { basic: 'style-guide/index.html', starlight: 'style-guide/index.html' };

async function build([name, page]) {
  const site = join(dir, name);
  await cp(join(root, 'examples', name), site, {
    recursive: true,
    filter: (path) => !/[\\/](node_modules|dist|\.astro|e2e)$/.test(path),
  });
  const manifest = JSON.parse(await readFile(join(site, 'package.json'), 'utf-8'));
  manifest.dependencies['astro-lookbook'] = `file:${tarball}`;
  await writeFile(join(site, 'package.json'), JSON.stringify(manifest));

  await run('npm', ['install', '--no-audit', '--no-fund'], { cwd: site });
  await run('npx', ['--no-install', 'astro', 'build'], { cwd: site });
  const html = await readFile(join(site, 'dist', page), 'utf-8');
  if (!html.includes('class="sg-app')) throw new Error(`${name}: no style guide in ${page}`);
  console.log(`${name}: installs from the tarball and builds`);
}

let tarball;
try {
  await run('pnpm', ['pack', '--pack-destination', dir], { cwd: join(root, 'packages/astro') });
  tarball = join(
    dir,
    (await readdir(dir)).find((file) => file.endsWith('.tgz')),
  );
  const results = await Promise.allSettled(Object.entries(pages).map(build));
  for (const { reason } of results) {
    if (!reason) continue;
    console.error(reason.message, reason.stdout ?? '', reason.stderr ?? '');
    process.exitCode = 1;
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
