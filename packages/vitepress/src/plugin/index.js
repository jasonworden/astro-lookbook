import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import { forPanels } from './panels.js';
import { forSlots, isBaseStyle } from './slots.js';

const PACKAGE = 'vitepress-lookbooklet';

/**
 * A file of the package, as Vite writes it in a module's id: with links followed, and `/` on Windows too.
 *
 * @param {string} path
 */
const own = (path) =>
  realpathSync(fileURLToPath(new URL(path, import.meta.url))).replaceAll('\\', '/');

const KIT = own('../core/kit.css');
/** What StyleGuide.vue takes the stylesheet's address from. */
const ADDRESS = own('../stylesheet.ts');

const CSS = /\.(?:css|less|sass|scss|styl|stylus|pcss|postcss|sss)(?:$|\?)/;
/** What Vite turns into JavaScript, or what a site reads as text. */
const NOT_A_STYLE = /[?&](?:url|raw|inline|commonjs-proxy)(?:$|[&=])/;

/** @param {string} id */
const isServedKit = (id) => id.startsWith(`${KIT}?`) && /[?&]direct(?:$|&)/.test(id);

/**
 * What the style guide needs from the site's build:
 *
 * - The kit's stylesheet as a file of its own, which only the style guide loads. VitePress puts all
 *   other CSS in one file, for every page.
 * - The site's CSS changed so that both themes work on one page (panels.js).
 * - The browser's look for text in the style guide's slots, which VitePress resets (slots.js).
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
   * @type {import('vitepress').SiteConfig & { assetsBase?: string }}
   */
  let vitepress;

  /**
   * What the module at `ADDRESS` has in a build: the stylesheet's address, as VitePress gives its own
   * files one.
   */
  const addressModule = async () => {
    const path = await fileName();
    const { assetsBase, site } = vitepress;
    // Both of these are new in VitePress 2. The first is for files on another host.
    if (assetsBase) return `export default ${JSON.stringify(assetsBase + path)};`;
    // The address differs from page to page, and only VitePress knows how deep each one is.
    if (site.base === './') {
      return `import { withBase } from 'vitepress';\nexport default withBase(${JSON.stringify(`/${path}`)});`;
    }
    return `export default ${JSON.stringify(site.base + path)};`;
  };

  /** The stylesheet's path in the built site. Its hash is of what's in it, as in Vite's own names. */
  const fileName = async () => {
    const hash = createHash('sha256')
      .update(await readFile(KIT))
      .digest('hex')
      .slice(0, 8);
    return `${vitepress.assetsDir}/lookbooklet.${hash}.css`;
  };

  /**
   * The site's CSS, changed for the style guide. Nothing if there's nothing to change.
   *
   * @this {Pick<ThisParameterType<Extract<import('vite').Plugin['transform'], Function>>, 'warn'>}
   * @param {string} code
   * @param {string} id
   */
  function change(code, id) {
    if (!CSS.test(id) || NOT_A_STYLE.test(id) || id.startsWith(KIT)) return undefined;
    try {
      let css = code;
      if (isBaseStyle(id)) {
        const freed = forSlots(code);
        if (freed) css = freed;
        else {
          this.warn(
            "This version of VitePress resets text in another way than vitepress-lookbooklet knows. Headings, paragraphs, lists and links in the style guide's slots may look wrong.",
          );
        }
      }
      const changed = forPanels(css) ?? css;
      return changed === code ? undefined : { code: changed, map: null };
    } catch (error) {
      // Browsers and Vite put up with a mistake in the CSS, so it shouldn't stop the build.
      if (!(error instanceof postcss.CssSyntaxError)) throw error;
      const { reason, line = 1, column = 1 } = error;
      // Vite adds the file and the position.
      this.warn({
        message: `${reason}. The style guide's panels may show this file's styles in the wrong theme.`,
        id,
        loc: { file: id, line, column },
      });
      return undefined;
    }
  }

  /** What `transform` has had, and Vite hasn't collected yet. */
  const seen = new Set();

  /**
   * In a build, UnoCSS has its CSS only once every module is done, too late for `transform`. It hands it
   * straight to the plugin of Vite's that collects the CSS. So what comes there without having been
   * through `transform` is changed on its way in.
   */
  function watchCollector() {
    const collector = config.plugins.find(({ name }) => name === 'vite:css-post');
    const hook = collector?.transform;
    // Another version of Vite may do it otherwise. Then only such CSS is left as it is.
    if (!hook) return;
    const collect = typeof hook === 'function' ? hook : hook.handler;
    /** @type {typeof collect} */
    const changeAndCollect = function (code, id, ...rest) {
      const late = seen.delete(id) ? undefined : change.call(this, code, id);
      return collect.call(this, late?.code ?? code, id, ...rest);
    };
    if (typeof hook === 'function') collector.transform = changeAndCollect;
    else hook.handler = changeAndCollect;
  }

  // With no `enforce`, `transform` runs after Vite has turned Sass and the like into CSS, and before it
  // collects the CSS.
  return {
    name: PACKAGE,
    // In dev, Vite would put what the package exports in one file, and this plugin wouldn't see `ADDRESS`.
    config: () => ({ optimizeDeps: { exclude: [PACKAGE] } }),
    configResolved(resolved) {
      config = resolved;
      const site = /** @type {{ vitepress?: import('vitepress').SiteConfig }} */ (resolved)
        .vitepress;
      if (!site) {
        throw new Error(
          'vitepress-lookbooklet works only in VitePress. Add it to `vite.plugins` in .vitepress/config.',
        );
      }
      vitepress = site;
      if (config.command === 'build') watchCollector();
    },
    async load(id) {
      // In dev, Vite would put the kit's stylesheet through the site's own CSS tools, which could break
      // it. They get nothing, and `transform` then gives the file as it is written.
      if (isServedKit(id)) return '';
      // In dev, a file in node_modules has a version after it.
      if (id.split('?')[0] !== ADDRESS) return undefined;
      if (config.command === 'serve') {
        return `export { default } from ${JSON.stringify(`${KIT}?url`)};`;
      }
      return addressModule();
    },
    async transform(code, id) {
      if (isServedKit(id)) return { code: await readFile(KIT, 'utf-8'), map: null };
      if (CSS.test(id)) seen.add(id);
      return change.call(this, code, id);
    },
    // Not `emitFile`, which adds it to the bundle: VitePress takes the first stylesheet there for the
    // site's own. It's copied as it is, because a build's CSS tools move some of its rules.
    async writeBundle() {
      // In MPA mode, the build for Node is the only one.
      if (config.build.ssr && !vitepress.mpa) return;
      const file = resolve(vitepress.outDir, await fileName());
      await mkdir(dirname(file), { recursive: true });
      await copyFile(KIT, file);
    },
  };
}
