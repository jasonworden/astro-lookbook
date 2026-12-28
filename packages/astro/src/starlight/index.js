import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { panelTokens } from './panel-tokens.js';

const STYLES = 'virtual:astro-lookbooklet/starlight-styles';
const TOKENS = 'virtual:astro-lookbooklet/starlight-tokens';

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
                vite: { plugins: [styles(config.customCss ?? [], fileURLToPath(astro.root))] },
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
 * @returns {import('vite').Plugin}
 */
function styles(customCss, root) {
  // As Starlight reads it: a path that starts with a dot is from the project's root.
  const site = customCss.map((id) =>
    id.startsWith('.') ? fileURLToPath(new URL(id, `file://${root}`)) : id,
  );

  return {
    name: 'astro-lookbooklet/starlight',
    resolveId(id) {
      return id === STYLES || id === TOKENS ? `\0${id}` : undefined;
    },
    async load(id) {
      if (id !== `\0${STYLES}` && id !== `\0${TOKENS}`) return undefined;

      /** @param {string} source */
      const locate = async (source) => {
        const found = await this.resolve(source, `${root}astro.config.mjs`);
        if (!found) throw new Error(`astro-lookbooklet: can't find the stylesheet "${source}"`);
        return found.id;
      };
      // The one that is exported says where the others are.
      const markdown = await locate('@astrojs/starlight/style/markdown.css');
      /** @param {string} name */
      const starlight = (name) => markdown.replace(/markdown\.css$/, `${name}.css`);

      if (id === `\0${STYLES}`) {
        const files = [
          // The order of Starlight's layers, so it goes first.
          starlight('layers'),
          starlight('props'),
          starlight('reset'),
          starlight('util'),
          markdown,
          ...site,
          fileURLToPath(new URL('./theme.css', import.meta.url)),
        ];
        return files.map((file) => `import ${JSON.stringify(file)};`).join('\n');
      }

      const files = [starlight('props'), ...(await Promise.all(site.map(locate)))]
        .map((file) => file.replace(/\?.*$/, ''))
        .filter((file) => file.endsWith('.css'));
      const sheets = files.map((file) => {
        this.addWatchFile(file);
        return readFile(file, 'utf-8');
      });
      return `export default ${JSON.stringify(panelTokens(...(await Promise.all(sheets))))};`;
    },
  };
}
