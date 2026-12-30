// @vitest-environment node
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Plugin } from 'postcss';
import * as vite6 from 'vite';
import type { CSSOptions, InlineConfig, Plugin as VitePlugin, Rollup } from 'vite';
import * as vite8 from 'vite-8';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SiteConfig } from 'vitepress';
import lookbooklet from './index.js';
import { forPanels } from './panels.js';

const KIT = fileURLToPath(new URL('../../../../core/kit.css', import.meta.url));
/** What StyleGuide.vue has the stylesheet's address from. */
const STYLESHEET = fileURLToPath(new URL('../stylesheet.ts', import.meta.url));

describe('transform', () => {
  const css = '.dark .x { order: 1; }';
  const warn = vi.fn();
  const transform = (id: string, code = css) =>
    (lookbooklet().transform as (code: string, id: string) => Promise<unknown>).call(
      { warn },
      code,
      id,
    );

  it.each([
    '/site/style.css',
    '/site/style.css?direct',
    '/site/style.scss',
    '/site/Layout.vue?vue&type=style&index=0&scoped=123&lang.css',
    '/site/Layout.vue?vue&type=style&index=1&lang.scss',
  ])('changes the CSS of %s', async (id) => {
    expect(await transform(id)).toEqual({
      code: expect.stringContaining('[data-sg-panel]'),
      map: null,
    });
  });

  it.each([
    '/site/style.css?url',
    '/site/style.css?raw',
    '/site/style.css?t=1&inline',
    '/site/style.css?commonjs-proxy',
    '/site/Layout.vue',
    '/site/css.ts',
    KIT,
  ])('leaves %s alone', async (id) => expect(await transform(id)).toBeUndefined());

  it("changes VitePress's reset for the slots, and for the panels", async () => {
    const id = '/x/vitepress/dist/client/theme-default/styles/base.css';
    expect(await transform(id, '.dark .x { order: 1; } p { margin: 0; }')).toEqual({
      code: expect.stringMatching(/\[data-sg-panel\][^]*p:where\(:not/),
      map: null,
    });
  });

  it("warns when VitePress's reset isn't what it knows", async () => {
    warn.mockClear();
    const id = '/x/vitepress/dist/client/theme-default/styles/base.css';
    expect(await transform(id, ':is(h1, p) { margin: 0; }')).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('resets text in another way'));
  });

  it('leaves CSS with nothing to change alone', async () => {
    expect(await transform('/site/style.css', '.x { order: 1; }')).toBeUndefined();
  });

  it.each([
    ['.a { color: red }\n } .dark .x {}', 'Unexpected }', 2, 2],
    ['.a {}\n.dark .x { color: red', 'Unclosed block', 2, 1],
  ])(
    'warns about CSS with a mistake in it, and leaves it alone: %s',
    async (code, reason, line, column) => {
      warn.mockClear();
      expect(await transform('/site/style.css', code)).toBeUndefined();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith({
        message: expect.stringContaining(reason),
        id: '/site/style.css',
        loc: { file: '/site/style.css', line, column },
      });
    },
  );

  it('passes on any other error', async () => {
    await expect(transform('/site/style.css', null as unknown as string)).rejects.toThrow();
  });
});

it('has dev load the package file by file', () => {
  const config = (lookbooklet().config as () => object)();
  expect(config).toEqual({ optimizeDeps: { exclude: ['vitepress-lookbooklet'] } });
});

it('gives the address to the package in node_modules, where dev adds a version to its files', async () => {
  const plugin = lookbooklet();
  (plugin.configResolved as (config: object) => void)({ command: 'serve', vitepress: {} });
  const load = (id: string) => (plugin.load as (id: string) => Promise<unknown>)(id);
  expect(await load(`${STYLESHEET}?v=1a2b`)).toContain(`kit.css?url`);
  expect(await load(`${STYLESHEET}x`)).toBeUndefined();
});

// The Vite of each VitePress. The plugin uses only what they have in common, so the types of one will do.
describe.each([
  ['Vite 6', vite6],
  ['Vite 8', vite8 as unknown as typeof vite6],
])('the stylesheet, on %s', (name, { build, createServer, version }) => {
  it('is on that Vite', () => expect(`Vite ${version.split('.')[0]}`).toBe(name));

  let site: string;
  beforeEach(() => {
    site = mkdtempSync(join(tmpdir(), 'lookbooklet-'));
    writeFileSync(join(site, 'site.css'), '.site { color: red; }');
    writeFileSync(
      join(site, 'main.js'),
      `import './site.css'; export { default } from ${JSON.stringify(STYLESHEET)};`,
    );
  });
  afterEach(() => rmSync(site, { recursive: true, force: true }));

  /** In place of VitePress's own, which knows the page that's being drawn. It has an alias for that name. */
  const pages = {
    name: 'pages',
    enforce: 'pre' as const,
    resolveId: (id: string) => (id === 'vitepress' ? '\0vitepress' : undefined),
    load: (id: string) =>
      id === '\0vitepress'
        ? 'export const withBase = (path) => `from the page: ${path}`;'
        : undefined,
  };

  /** Vite's own build, set up as VitePress does it. */
  async function buildSite(
    options: InlineConfig = {},
    { assetsDir = 'assets', ...vitepress }: Partial<SiteConfig & { assetsBase: string }> = {},
  ) {
    const { base = '/', plugins = [lookbooklet()] } = options;
    const config = {
      root: site,
      configFile: false,
      logLevel: 'silent',
      ...options,
      plugins: [pages, ...plugins],
      vitepress: { site: { base }, assetsDir, outDir: join(site, 'dist'), ...vitepress },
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
    ['/sub/', 'static/files'],
  ])('has an address under base %s and in %s', async (base, assetsDir) => {
    const { output, address } = await buildSite({ base }, { assetsDir });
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

  it('is only written for browsers, but Node has its address', async () => {
    // VitePress passes the same plugin to both builds, one after the other.
    const plugins = [lookbooklet()];
    const client = await buildSite({ plugins });
    const server = await buildSite({ plugins, build: { ssr: true, outDir: 'server' } });
    expect(server.address).toBe(client.address);
    expect(existsSync(join(site, 'dist', client.address))).toBe(true);
    const files = readdirSync(join(site, 'server'), { recursive: true }).map(String);
    expect(files).toContain('main.js');
    expect(files.filter((file) => file.includes('lookbooklet'))).toEqual([]);
  });

  it('has an address that VitePress works out for each page, under a relative base', async () => {
    const { address } = await buildSite({ base: './' });
    expect(address).toMatch(/^from the page: \/assets\/lookbooklet\.[\da-f]{8}\.css$/);
  });

  it('has an address on the host that the site’s files are on', async () => {
    const assetsBase = 'https://cdn.example.com/x/';
    for (const base of ['/sub/', './']) {
      const { address } = await buildSite({ base }, { assetsBase });
      expect(address.startsWith(`${assetsBase}assets/lookbooklet.`), base).toBe(true);
      // Still with the site's other files, to go where they go.
      expect(existsSync(join(site, 'dist', address.slice(assetsBase.length)))).toBe(true);
    }
  });

  it('is written by the only build there is in MPA mode, which is for Node', async () => {
    const { address } = await buildSite({ build: { ssr: true, outDir: 'server' } }, { mpa: true });
    expect(readFileSync(join(site, 'dist', address))).toEqual(readFileSync(KIT));
  });

  it("needs VitePress, and says so when it isn't there", async () => {
    const options = { root: site, configFile: false, logLevel: 'silent' } as const;
    await expect(build({ ...options, plugins: [lookbooklet()] })).rejects.toThrow(
      'vitepress-lookbooklet works only in VitePress. Add it to `vite.plugins` in .vitepress/config.',
    );
  });

  /** As UnoCSS does in a build: its CSS goes to the plugin that collects it, once the modules are done. */
  const late = (css: string): VitePlugin => {
    let collector: VitePlugin;
    return {
      name: 'late',
      configResolved({ plugins }) {
        collector = plugins.find((plugin) => plugin.name === 'vite:css-post')!;
      },
      resolveId: (id) => (id === 'late.css' ? '/late.css' : undefined),
      load: (id) => (id === '/late.css' ? '.placeholder { color: red; }' : undefined),
      renderChunk: {
        order: 'pre',
        async handler() {
          const { transform } = collector;
          const collect = typeof transform === 'function' ? transform : transform!.handler;
          await collect.call(this as never, css, '/late.css');
          return null;
        },
      },
    };
  };
  it.each([
    ['before', (css: string) => [late(css), lookbooklet()]],
    ['after', (css: string) => [lookbooklet(), late(css)]],
  ])(
    'changes CSS that comes once the modules are done, with its plugin %s',
    async (_name, plugins) => {
      writeFileSync(
        join(site, 'main.js'),
        `import './site.css'; import 'late.css'; export { default } from ${JSON.stringify(STYLESHEET)};`,
      );
      writeFileSync(join(site, 'site.css'), '.dark .early { order: 1; }');
      const { output } = await buildSite({ plugins: plugins('.dark .late { order: 2; }') });
      const css = String(
        (output.find(({ fileName }) => fileName.endsWith('.css')) as Rollup.OutputAsset).source,
      );
      expect(css).not.toContain('placeholder');
      // Both are changed, and neither of them twice.
      const selectors = (name: string) => css.split(`.${name}`).length - 1;
      expect(selectors('early')).toBe(
        forPanels('.dark .early { order: 1; }')!.split('.early').length - 1,
      );
      expect(selectors('late')).toBe(selectors('early'));
    },
  );

  // A site's CSS tools are set up for the site, and could break the kit.
  const rename: Plugin = {
    postcssPlugin: 'rename',
    Rule: (rule) => void (rule.selector = '.gone'),
  };
  const refuse: Plugin = {
    postcssPlugin: 'refuse',
    Rule(rule) {
      throw rule.error('No rules');
    },
  };
  it.each<[string, CSSOptions]>([
    ['nothing', {}],
    ['a PostCSS plugin that changes every rule', { postcss: { plugins: [rename] } }],
    ['a PostCSS plugin that takes no rule', { postcss: { plugins: [refuse] } }],
    ['Lightning CSS', { transformer: 'lightningcss' }],
  ])("is the kit's own file, as written, in dev with %s", async (_name, css) => {
    const config = {
      root: site,
      base: '/sub/',
      configFile: false,
      logLevel: 'silent',
      css,
      server: { port: 4720, ws: false, fs: { allow: [site, KIT] } },
      optimizeDeps: { noDiscovery: true },
      plugins: [lookbooklet()],
      vitepress: {},
    } satisfies InlineConfig & { vitepress: object };
    const server = await createServer(config);
    try {
      const { default: address } = await server.ssrLoadModule(STYLESHEET);
      expect(address).toBe(`/sub/@fs${KIT}`);
      await server.listen();
      // As a `<link>` asks for it.
      const response = await fetch(new URL(address, server.resolvedUrls!.local[0]), {
        headers: { accept: 'text/css,*/*;q=0.1' },
      });
      expect(response.headers.get('content-type')).toContain('text/css');
      expect(await response.text()).toBe(readFileSync(KIT, 'utf-8'));
    } finally {
      await server.close();
    }
  });
});
