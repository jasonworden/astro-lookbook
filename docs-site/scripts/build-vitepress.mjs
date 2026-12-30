// Builds the VitePress site in the current folder, without the pages that are only for tests:
//
//   node build-vitepress.mjs <base> <outDir>
//
// VitePress writes a list of its pages into each page, so they can't be deleted afterwards. Its command
// has no option for this, but its `build()` shows the config before it starts.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isLeftOut } from './demos.mjs';

const [base, outDir] = process.argv.slice(2);
// The example's own VitePress. This site doesn't depend on it.
const vitepress = createRequire(join(process.cwd(), 'package.json')).resolve('vitepress');
const { build } = await import(pathToFileURL(vitepress).href);

await build('.', {
  base,
  outDir,
  onAfterConfigResolve(/** @type {{ pages: string[] }} */ config) {
    config.pages = config.pages.filter((page) => !isLeftOut(page));
  },
});
