import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { forPanels } from './panels.js';

const STYLESHEET = 'virtual:lookbooklet/stylesheet';

// As Vite writes it in a module's id: with links followed, and `/` on Windows too.
const KIT = realpathSync(fileURLToPath(new URL('../core/kit.css', import.meta.url))).replaceAll(
  '\\',
  '/',
);

const CSS = /\.(?:css|less|sass|scss|styl|stylus|pcss|postcss|sss)(?:$|\?)/;
/** What Vite turns into JavaScript, or what a site reads as text. */
const NOT_A_STYLE = /[?&](?:url|raw|inline|commonjs-proxy)(?:$|[&=])/;

/**
 * What the style guide needs from the site's build:
 *
 * - The kit's stylesheet as a file of its own, which only the style guide loads. VitePress puts all
 *   other CSS in one file, for every page.
 * - The site's CSS changed so that both themes work on one page (panels.js).
 *
 * @returns {import('vite').Plugin}
 */
export default function lookbooklet() {
  /** @type {import('vite').ResolvedConfig} */
  let config;

  /**
   * VitePress's own settings. It doesn't pass `assetsDir` on to Vite's, and Vite changes a relative
   * `base` in the build for Node, so the two builds would disagree.
   *
   * @type {import('vitepress').SiteConfig}
   */
  let vitepress;

  /** The stylesheet's path in the built site. Its hash is of what's in it, as in Vite's own names. */
  const fileName = async () => {
    const hash = createHash('sha256')
      .update(await readFile(KIT))
      .digest('hex')
      .slice(0, 8);
    return `${vitepress.assetsDir}/lookbooklet.${hash}.css`;
  };

  // With no `enforce`, `transform` runs after Vite has turned Sass and the like into CSS, and before it
  // collects the CSS.
  return {
    name: 'vitepress-lookbooklet',
    configResolved(resolved) {
      config = resolved;
      ({ vitepress } = /** @type {{ vitepress: import('vitepress').SiteConfig }} */ (
        /** @type {unknown} */ (resolved)
      ));
    },
    resolveId(id) {
      return id === STYLESHEET ? `\0${STYLESHEET}` : undefined;
    },
    async load(id) {
      if (id !== `\0${STYLESHEET}`) return undefined;
      if (config.command === 'serve') {
        return `export { default } from ${JSON.stringify(`${KIT}?url`)};`;
      }
      return `export default ${JSON.stringify(vitepress.site.base + (await fileName()))};`;
    },
    transform(code, id) {
      if (!CSS.test(id) || NOT_A_STYLE.test(id) || id.startsWith(KIT)) return undefined;
      const changed = forPanels(code);
      return changed === undefined ? undefined : { code: changed, map: null };
    },
    // Not `emitFile`, which adds it to the bundle: VitePress takes the first stylesheet there for the
    // site's own. It's copied as it is, because a build's CSS tools move some of its rules.
    async writeBundle() {
      if (config.build.ssr) return;
      const file = resolve(config.root, config.build.outDir, await fileName());
      await mkdir(dirname(file), { recursive: true });
      await copyFile(KIT, file);
    },
  };
}
