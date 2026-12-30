// @vitest-environment node
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import starlightLookbooklet from './index.js';

const require = createRequire(import.meta.url);
const markdown = require.resolve('@astrojs/starlight/style/markdown.css');

/** The plugin that a site with this Starlight config gets, reduced to what loads a module of the kit's. */
function loaderFor(config: object): (id: string) => Promise<string> {
  let load: ((id: string) => Promise<string>) | undefined;
  const addIntegration = ({ hooks }: { hooks: Record<string, (options: object) => void> }) =>
    hooks['astro:config:setup']!({
      config: { root: new URL('file:///site/') },
      updateConfig({ vite }: { vite: { plugins: { load: (id: string) => Promise<string> }[] } }) {
        const context = {
          resolve: (id: string) => ({ id: id.startsWith('@') ? require.resolve(id) : id }),
          addWatchFile() {},
        };
        load = vite.plugins[0]!.load.bind(context);
      },
    });
  const setup = starlightLookbooklet().hooks['config:setup'] as (options: object) => void;
  setup({ config, addIntegration });
  return load!;
}

describe('the styles for a style guide on a Starlight site', () => {
  it("are all those of Starlight's own pages, in the same order", async () => {
    const page = readFileSync(join(dirname(markdown), '../components/Page.astro'), 'utf-8');
    const starlights = [...page.matchAll(/^import '\.\.\/style\/([\w-]+\.css)';$/gm)].map(
      ([, name]) => name,
    );
    expect(starlights).toContain('props.css');
    const module = await loaderFor({})('\0virtual:astro-lookbooklet/starlight-styles');
    const loaded = [...module.matchAll(/^import "(.+)";$/gm)].map(([, file]) => basename(file!));
    expect(loaded.filter((name) => starlights.includes(name))).toEqual(starlights);
  });
});
