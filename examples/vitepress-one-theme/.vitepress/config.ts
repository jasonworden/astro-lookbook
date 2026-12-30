import { defineConfig } from 'vitepress';
import lookbooklet from 'vitepress-lookbooklet/plugin';

export default defineConfig({
  title: 'Umbra',
  description: 'A star party that only meets at night.',
  lang: 'en',
  cleanUrls: true,
  // The site is dark, and has no toggle. This keeps VitePress's own styles dark too.
  appearance: 'force-dark',
  // No link beside each heading: they need styles that this layout doesn't have.
  markdown: { anchor: { permalink: () => {} } },
  // Out of sight of Git, Prettier and ESLint.
  cacheDir: './node_modules/.vitepress',
  vite: { plugins: [lookbooklet()] },
});
