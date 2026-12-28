// @vitest-environment node
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, createServer, type InlineConfig, type Rollup } from 'vite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import lookbooklet from './index.js';

const KIT = fileURLToPath(new URL('../../../../core/kit.css', import.meta.url));
const STYLESHEET = 'virtual:lookbooklet/stylesheet';

describe('transform', () => {
  const css = '.dark .x { order: 1; }';
  const transform = (id: string, code = css) =>
    (lookbooklet().transform as (code: string, id: string) => unknown)(code, id);

  it.each([
    '/site/style.css',
    '/site/style.css?direct',
    '/site/style.scss',
    '/site/Layout.vue?vue&type=style&index=0&scoped=123&lang.css',
    '/site/Layout.vue?vue&type=style&index=1&lang.scss',
  ])('changes the CSS of %s', (id) => {
    expect(transform(id)).toEqual({ code: expect.stringContaining('[data-sg-panel]'), map: null });
  });

  it.each([
    '/site/style.css?url',
    '/site/style.css?raw',
    '/site/style.css?t=1&inline',
    '/site/style.css?commonjs-proxy',
    '/site/Layout.vue',
    '/site/css.ts',
    KIT,
    `${KIT}?direct`,
  ])('leaves %s alone', (id) => expect(transform(id)).toBeUndefined());

  it('leaves CSS with nothing to change alone', () => {
    expect(transform('/site/style.css', '.x { order: 1; }')).toBeUndefined();
  });
});

describe('the stylesheet', () => {
  let site: string;
  beforeEach(() => {
    site = mkdtempSync(join(tmpdir(), 'lookbooklet-'));
    writeFileSync(join(site, 'site.css'), '.site { color: red; }');
    writeFileSync(
      join(site, 'main.js'),
      `import './site.css'; export { default } from '${STYLESHEET}';`,
    );
  });
  afterEach(() => rmSync(site, { recursive: true, force: true }));

  /** Vite's own build, set up as VitePress does it. */
  async function buildSite(options: InlineConfig = {}, assetsDir = 'assets') {
    const { base = '/' } = options;
    const config = {
      root: site,
      configFile: false,
      logLevel: 'silent',
      plugins: [lookbooklet()],
      ...options,
      vitepress: { site: { base }, assetsDir },
      build: {
        cssCodeSplit: false,
        rollupOptions: {
          input: join(site, 'main.js'),
          preserveEntrySignatures: 'strict',
          output: {
            entryFileNames: 'main.js',
            assetFileNames: `${assetsDir}/[name].[hash].[ext]`,
          },
        },
        ...options.build,
      },
    } satisfies InlineConfig & { vitepress: object };
    const { output } = (await build(config)) as Rollup.RollupOutput;
    const main = pathToFileURL(join(site, options.build?.outDir ?? 'dist', 'main.js')).href;
    return { output, address: ((await import(main)) as { default: string }).default };
  }

  it.each([
    ['/', 'assets'],
    ['/sub/', 'assets'],
    ['./', 'assets'],
    ['/sub/', 'static/files'],
  ])('has an address under base %s and in %s', async (base, assetsDir) => {
    const { output, address } = await buildSite({ base }, assetsDir);
    expect(address.startsWith(`${base}${assetsDir}/`)).toBe(true);
    const file = address.slice(base.length + assetsDir.length + 1);
    expect(file).toMatch(/^lookbooklet\.[\da-f]{8}\.css$/);
    // Byte for byte, not compiled.
    expect(readFileSync(join(site, 'dist', assetsDir, file))).toEqual(readFileSync(KIT));

    // VitePress takes the first stylesheet in the bundle for the site's own.
    const stylesheets = output.filter(({ fileName }) => fileName.endsWith('.css'));
    expect(stylesheets).toHaveLength(1);
    expect(stylesheets[0]).toMatchObject({ source: expect.stringContaining('.site') });
  });

  it.each(['/', './'])(
    'is only written for browsers, but Node has its address: %s',
    async (base) => {
      // VitePress passes the same plugin to both builds, one after the other.
      const plugins = [lookbooklet()];
      const client = await buildSite({ base, plugins });
      const server = await buildSite({ base, plugins, build: { ssr: true, outDir: 'server' } });
      expect(server.address).toBe(client.address);
      expect(existsSync(join(site, 'dist', client.address))).toBe(true);
      const files = readdirSync(join(site, 'server'), { recursive: true }).map(String);
      expect(files).toContain('main.js');
      expect(files.filter((file) => file.includes('lookbooklet'))).toEqual([]);
    },
  );

  it("is the kit's own file in dev", async () => {
    const server = await createServer({
      root: site,
      base: '/sub/',
      configFile: false,
      logLevel: 'silent',
      server: { middlewareMode: true, ws: false },
      optimizeDeps: { noDiscovery: true },
      plugins: [lookbooklet()],
    });
    try {
      const { default: address } = await server.ssrLoadModule(STYLESHEET);
      expect(address).toBe(`/sub/@fs${KIT}`);
    } finally {
      await server.close();
    }
  });
});
