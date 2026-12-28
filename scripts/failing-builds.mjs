// Builds small VitePress sites whose style guides have a mistake, and checks that each build stops with
// the error that says what's wrong. Vue only logs an error thrown while a page is built, so a build
// could pass with a broken style guide. One good site, under a `base`, shows that the others fail for
// their mistake alone.
import { execFile } from 'node:child_process';
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = join(root, 'packages/vitepress');

const BASE = '/sub/';

const config = (
  plugin,
) => `${plugin ? "import lookbook from 'vitepress-lookbooklet/plugin';\n" : ''}
export default {
  base: '${BASE}',
  ${plugin ? 'vite: { plugins: [lookbooklet()] },' : ''}
};
`;

const PAGE = `---
layout: false
---

<script setup>
import Page from './.vitepress/theme/Page.vue';
</script>

<Page />
`;

/** A page of the style guide, with `groups` as its content. */
const page = (groups, script = '') => `<script setup>
import { defineAsyncComponent } from 'vue';
import { Group, Story, StyleGuide } from 'vitepress-lookbooklet';
import Nested from './Nested.vue';
${script}
</script>

<template>
  <StyleGuide title="Style guide">
    <template #intro><h1>Style guide</h1></template>
${groups}
  </StyleGuide>
</template>
`;

// Stories in a component of the site's own are the usual case, so the good site has one.
const NESTED = `<script setup>
import { Group, Story } from 'vitepress-lookbooklet';
</script>

<template>
  <Group title="Nested"><Story title="Nested story">Nested.</Story></Group>
</template>
`;

const LATE = `<script setup>
import { Story } from 'vitepress-lookbooklet';
</script>

<template>
  <Story title="Late story">Late.</Story>
</template>
`;

const group = (title, stories) => `    <Group title="${title}">${stories}</Group>\n`;
const story = (title) => `<Story title="${title}">Sample.</Story>`;

const GOOD = group('Colors', story('Link color')) + '    <Nested />\n';

/** Each site with a mistake, and what its build has to say. */
const failures = {
  'a repeated group': {
    groups: GOOD + group('Colors', story('Text color')),
    message: 'The group "Colors" makes the id "colors", which is already taken.',
  },
  'a taken id': {
    groups: GOOD + group('Type', story('Link color')),
    message: 'The story "Link color" has the id "link-color", which is already taken.',
  },
  'a story outside a group': {
    groups: GOOD + `    ${story('Alone')}\n`,
    message: 'The story "Alone" is not inside a group.',
  },
  'a story in an async component': {
    groups: GOOD + group('Later', '<Late />'),
    script: "const Late = defineAsyncComponent(() => import('./Late.vue'));",
    message: 'Late story',
  },
  'no plugin': {
    groups: GOOD,
    plugin: false,
    message: 'vitepress-lookbooklet/plugin',
  },
};

/** Links the workspace's package, VitePress and Vue, which every site below `dir` then finds. */
async function link(dir) {
  const vitepress = await realpath(join(pkg, 'node_modules/vitepress'));
  const require = createRequire(join(vitepress, 'package.json'));
  const vue = dirname(require.resolve('vue/package.json'));
  await mkdir(join(dir, 'node_modules'));
  const links = { 'vitepress-lookbooklet': pkg, vitepress, vue };
  for (const [name, target] of Object.entries(links)) {
    // A junction needs no rights on Windows. Other systems ignore the type.
    await symlink(target, join(dir, 'node_modules', name), 'junction');
  }
  await writeFile(join(dir, 'package.json'), '{ "type": "module" }\n');
  return join(vitepress, 'bin/vitepress.js');
}

/** Writes a site and builds it. */
async function build(dir, bin, name, { groups, script, plugin = true }) {
  const site = join(dir, name.replaceAll(' ', '-'));
  const theme = join(site, '.vitepress/theme');
  await mkdir(theme, { recursive: true });
  await writeFile(join(site, '.vitepress/config.ts'), config(plugin));
  await writeFile(join(site, 'style-guide.md'), PAGE);
  await writeFile(join(theme, 'Page.vue'), page(groups, script));
  await writeFile(join(theme, 'Nested.vue'), NESTED);
  await writeFile(join(theme, 'Late.vue'), LATE);
  try {
    const options = { cwd: site, timeout: 300_000 };
    const { stdout, stderr } = await run(process.execPath, [bin, 'build'], options);
    return { site, failed: false, output: stdout + stderr };
  } catch (error) {
    return { site, failed: true, output: `${error.stdout}${error.stderr}` };
  }
}

async function mustFail(dir, bin, name, mistake) {
  const { failed, output } = await build(dir, bin, name, mistake);
  if (!failed) throw new Error(`${name}: the build passed\n${output}`);
  if (!output.includes(mistake.message)) {
    throw new Error(`${name}: the build failed without "${mistake.message}"\n${output}`);
  }
  console.log(`${name}: the build stops, and says why`);
}

async function mustBuild(dir, bin) {
  const name = 'a good site';
  const { site, failed, output } = await build(dir, bin, name, { groups: GOOD });
  if (failed) throw new Error(`${name}: the build failed\n${output}`);
  const dist = join(site, '.vitepress/dist');
  const html = await readFile(join(dist, 'style-guide.html'), 'utf-8');
  for (const id of ['link-color', 'nested-story']) {
    if (!html.includes(`href="#${id}"`)) throw new Error(`${name}: no link to "${id}"`);
  }
  const sheet = (await readdir(join(dist, 'assets'))).find((file) =>
    /^lookbooklet\.\w+\.css$/.test(file),
  );
  if (!sheet) throw new Error(`${name}: the kit's stylesheet wasn't written`);
  if (!html.includes(`href="${BASE}assets/${sheet}"`)) {
    throw new Error(`${name}: the page doesn't link ${BASE}assets/${sheet}`);
  }
  console.log(`${name}: builds, with its stylesheet at ${BASE}assets/`);
}

const dir = await mkdtemp(join(tmpdir(), 'lookbooklet-fail-'));
try {
  const bin = await link(dir);
  const results = await Promise.allSettled([
    mustBuild(dir, bin),
    ...Object.entries(failures).map(([name, mistake]) => mustFail(dir, bin, name, mistake)),
  ]);
  for (const { reason } of results) {
    if (!reason) continue;
    console.error(reason.message);
    process.exitCode = 1;
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
