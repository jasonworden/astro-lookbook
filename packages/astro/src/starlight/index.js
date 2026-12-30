import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { panelTokens } from './panel-tokens.js';

const STYLES = 'virtual:astro-lookbooklet/starlight-styles';
const TOKENS = 'virtual:astro-lookbooklet/starlight-tokens';
const CODE = 'virtual:astro-lookbooklet/starlight-code';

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
 * @returns {import('vite').Plugin}
 */
function styles(customCss, root, hasCode) {
  // As Starlight reads it: a path that starts with a dot is from the project's root.
  const site = customCss.map((id) =>
    id.startsWith('.') ? fileURLToPath(new URL(id, `file://${root}`)) : id,
  );

  return {
    name: 'astro-lookbooklet/starlight',
    resolveId(id) {
      return [STYLES, TOKENS, CODE].includes(id) ? `\0${id}` : undefined;
    },
    async load(id) {
      if (![STYLES, TOKENS, CODE].some((module) => id === `\0${module}`)) return undefined;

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
        if (!hasCode) return `export default async () => '';`;
        // What Starlight's <Code> draws with, which has read all of the site's settings for it. It's
        // beside the components, and Starlight's dependency, not the site's.
        const components = await locate('astro-expressive-code/components', markdown);
        const renderer = components.replace(/index\.ts$/, 'renderer.ts');
        return `import { getRenderer } from ${JSON.stringify(renderer)};
export default async () => (await getRenderer()).ec.getThemeStyles();`;
      }

      if (id === `\0${STYLES}`) {
        const files = [
          // The order of Starlight's layers, so it goes first.
          starlight('layers'),
          starlight('props'),
          starlight('reset'),
          starlight('asides'),
          starlight('util'),
          markdown,
          ...site,
          fileURLToPath(new URL('./theme.css', import.meta.url)),
        ];
        return files.map((file) => `import ${JSON.stringify(file)};`).join('\n');
      }

      const files = [starlight('props'), ...(await Promise.all(site.map((id) => locate(id))))]
        .map((file) => file.replace(/\?.*$/, ''))
        .filter((file) => file.endsWith('.css'));
      const sheets = files.map((file) => {
        this.addWatchFile(file);
        return readFile(file, 'utf-8');
      });
      // The page can have these before Starlight's stylesheets, and a layer's place is where it's first
      // named, so the order of Starlight's comes along.
      const layers = await readFile(starlight('layers'), 'utf-8');
      return `export default ${JSON.stringify(layers + panelTokens(...(await Promise.all(sheets))))};`;
    },
  };
}
