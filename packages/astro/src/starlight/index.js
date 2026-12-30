import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { panelRules } from './panel-rules.js';
import { componentStyles } from './panel-tokens.js';

const STYLES = 'virtual:astro-lookbooklet/starlight-styles';
const TOKENS = 'virtual:astro-lookbooklet/starlight-tokens';
const CODE = 'virtual:astro-lookbooklet/starlight-code';
const THEME = 'virtual:astro-lookbooklet/starlight-theme';
const MODULES = [STYLES, TOKENS, CODE, THEME];

const PANEL_TOKENS = fileURLToPath(new URL('./panel-tokens.js', import.meta.url));

/** A stylesheet that goes on a page, a component's too, and not one that a module reads as text. */
const isStylesheet = (/** @type {string} */ id) =>
  /\.(?:css|s[ac]ss|less|styl|stylus|pcss|postcss)(?:$|\?)/.test(id) &&
  !/[?&](?:inline|raw|url)\b/.test(id);

/**
 * Lets a style guide page use a Starlight site's look, in both themes at once. Starlight loads its
 * stylesheets on its own pages only, and its package exports just one of them. This finds the rest,
 * and the site's `customCss`, for StarlightHead.astro to load.
 *
 * @returns {import('@astrojs/starlight/types').StarlightPlugin}
 */
export default function starlightLookbooklet() {
  return {
    name: 'astro-lookbooklet',
    hooks: {
      'config:setup'({ config, addIntegration }) {
        addIntegration({
          name: 'astro-lookbooklet/starlight',
          hooks: {
            'astro:config:setup'({ config: astro, updateConfig }) {
              updateConfig({
                vite: {
                  plugins: [
                    styles(
                      config.customCss ?? [],
                      fileURLToPath(astro.root),
                      config.expressiveCode !== false,
                      config.components?.ThemeProvider,
                    ),
                  ],
                },
              });
            },
          },
        });
      },
    },
  };
}

/**
 * @param {string[]} customCss
 * @param {string} root
 * @param {boolean} hasCode Whether Starlight draws code blocks with Expressive Code.
 * @param {string} [themeProvider] The site's own, or its theme's, in place of Starlight's.
 * @returns {import('vite').Plugin}
 */
function styles(customCss, root, hasCode, themeProvider) {
  // As Starlight reads them: a path that starts with a dot is from the project's root.
  const fromRoot = (/** @type {string} */ id) =>
    id.startsWith('.') ? fileURLToPath(new URL(id, `file://${root}`)) : id;
  const site = customCss.map(fromRoot);

  return {
    name: 'astro-lookbooklet/starlight',
    resolveId(id) {
      return MODULES.includes(id) ? `\0${id}` : undefined;
    },
    async load(id) {
      if (!MODULES.some((module) => id === `\0${module}`)) return undefined;

      if (id === `\0${THEME}`) {
        const provider = themeProvider ?? '@astrojs/starlight/components/ThemeProvider.astro';
        return `export { default } from ${JSON.stringify(fromRoot(provider))};`;
      }

      /** @param {string} source */
      const locate = async (source, from = `${root}astro.config.mjs`) => {
        const found = await this.resolve(source, from);
        if (!found) throw new Error(`astro-lookbooklet: can't find "${source}"`);
        return found.id;
      };
      // The one that is exported says where the others are.
      const markdown = await locate('@astrojs/starlight/style/markdown.css');
      /** @param {string} name */
      const starlight = (name) => markdown.replace(/markdown\.css$/, `${name}.css`);

      if (id === `\0${CODE}`) {
        if (!hasCode) return `export default async () => ({ themes: '', shared: [] });`;
        // What Starlight's <Code> draws with, which has read all of the site's settings for it. It's
        // beside the components, and Starlight's dependency, not the site's.
        const components = await locate('astro-expressive-code/components', markdown);
        const renderer = components.replace(/index\.ts$/, 'renderer.ts');
        return `import { getRenderer } from ${JSON.stringify(renderer)};
export default async () => {
  const { ec } = await getRenderer();
  const { renderedGroupAst } = await ec.render({
    code: ' ',
    language: 'txt',
    parentDocument: { positionInDocument: { groupIndex: 0 } },
  });
  const shared = renderedGroupAst.children.filter(({ tagName }) => ['link', 'style', 'script'].includes(tagName));
  return { themes: await ec.getThemeStyles(), shared };
};`;
      }

      if (id === `\0${STYLES}`) {
        const files = [
          // First, as on Starlight's pages, because a theme may put its layers in an order with Starlight's.
          ...site,
          starlight('layers'),
          starlight('props'),
          starlight('reset'),
          starlight('asides'),
          starlight('util'),
          markdown,
          fileURLToPath(new URL('./theme.css', import.meta.url)),
        ];
        return files.map((file) => `import ${JSON.stringify(file)};`).join('\n');
      }

      const badge = markdown.replace(/style\/markdown\.css$/, 'user-components/Badge.astro');
      this.addWatchFile(badge);
      // As text once Vite is done with them, so with what they `@import`, and from Sass too.
      const [props, ...sheets] = [
        starlight('props'),
        ...(await Promise.all(site.map((id) => locate(id)))),
      ].map((file) => `${file}${file.includes('?') ? '&' : '?'}inline`);
      // The page can have these before the stylesheets themselves, and a layer's place is where it's
      // first named, so the order of the layers comes along: the site's, and then Starlight's.
      const layers = await readFile(starlight('layers'), 'utf-8');
      return `import { layerOrder, panelTokens } from ${JSON.stringify(PANEL_TOKENS)};
import props from ${JSON.stringify(props)};
${sheets.map((file, i) => `import sheet${i} from ${JSON.stringify(file)};`).join('\n')}
const badge = ${JSON.stringify(componentStyles(await readFile(badge, 'utf-8')))};
const sheets = [${sheets.map((_, i) => `sheet${i}`).join(', ')}];
export default layerOrder(...sheets, ${JSON.stringify(layers)}) + panelTokens(props, badge, ...sheets);`;
    },
    // Vite's own CSS plugin is before this one, so the CSS is plain by now, and what it imports is in it.
    transform(code, id) {
      const css = isStylesheet(id) ? panelRules(code) : undefined;
      return css === undefined ? undefined : { code: css, map: null };
    },
  };
}
