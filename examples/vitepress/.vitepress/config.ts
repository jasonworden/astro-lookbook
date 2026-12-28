import { defineConfig } from 'vitepress';
import lookbooklet from 'vitepress-lookbooklet/plugin';

export default defineConfig({
  title: 'Nocturne',
  description: 'Sunscreen for vampires.',
  lang: 'en',
  cleanUrls: true,
  // Let the knob of the theme toggle slide. VitePress turns transitions off as the theme changes.
  appearance: { disableTransition: false },
  // No link beside each heading: they need styles that this layout doesn't have.
  markdown: { anchor: { permalink: () => {} } },
  // Out of sight of Git, Prettier and ESLint.
  cacheDir: './node_modules/.vitepress',
  vite: { plugins: [lookbooklet()] },
  // For /stress/, whose page is dark before any script runs.
  transformHtml: (html, _file, { pageData }) =>
    pageData.frontmatter.dark ? html.replace('<html ', '<html class="dark" ') : undefined,
});
