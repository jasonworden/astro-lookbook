import { type RehypePlugin, unified } from '@astrojs/markdown-remark';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightLookbooklet from 'astro-lookbooklet/starlight';
import starlightLinksValidator from 'starlight-links-validator';
import starlightLlmsTxt from 'starlight-llms-txt';
import { contentSync } from './src/content-sync/integration';
import { FIRST_PAGE, sidebar } from './src/content-sync/manifest';
import { rehypeExternalLinks } from './src/lib/rehype-external-links';
import { REPO, SITE, SITE_NAME } from './src/site';

const DESCRIPTION =
  "A style guide page for your Astro or VitePress site, with your site's own colors, type and buttons.";

export default defineConfig({
  site: SITE,
  redirects: { '/docs': FIRST_PAGE.astro },
  vite: {
    build: {
      // The browser target. ESLint holds the source to it too.
      target: 'baseline-widely-available',
    },
  },
  markdown: {
    processor: unified({
      // The cast: the plugin types only the part of the tree that it reads.
      rehypePlugins: [[rehypeExternalLinks as RehypePlugin, { site: SITE }]],
      // The text is the files' own. It would also turn `--` in a heading into a dash, which changes
      // the heading's id.
      smartypants: false,
    }),
  },
  integrations: [
    // Before Starlight, which reads the pages that this writes.
    contentSync(),
    starlight({
      title: SITE_NAME,
      description: DESCRIPTION,
      social: [
        { icon: 'npm', label: 'npm', href: 'https://www.npmjs.com/package/lookbooklet' },
        { icon: 'github', label: 'GitHub', href: REPO },
      ],
      // Starlight has one sidebar for all pages. The route middleware picks a page's own group.
      sidebar: [
        { label: 'astro', items: sidebar('astro') },
        { label: 'vitepress', items: sidebar('vitepress') },
      ],
      routeMiddleware: './src/lib/route-data.ts',
      plugins: [
        // Stops the build at a link that leads to no page or heading.
        starlightLinksValidator(),
        // /llms.txt, /llms-full.txt and /llms-small.txt.
        starlightLlmsTxt({
          description: DESCRIPTION,
          details: [
            `- [AGENTS.md](${SITE}/AGENTS.md) lists every page of the docs as Markdown.`,
            `- [skill.md](${SITE}/skill.md) tells an agent how to build the style guide of a site that's designed already.`,
          ].join('\n'),
          promote: [
            'docs/init',
            'docs/astro',
            'docs/astro/**',
            'docs/vitepress',
            'docs/vitepress/**',
          ],
          customSets: [
            {
              label: 'Astro',
              description: 'the docs for Astro and Starlight sites',
              paths: ['docs/init', 'docs/astro', 'docs/astro/**'],
            },
            {
              label: 'VitePress',
              description: 'the docs for VitePress sites',
              paths: ['docs/init', 'docs/vitepress', 'docs/vitepress/**'],
            },
          ],
          // The "Section titled" link beside each heading.
          customSelectors: { all: ['.sl-anchor-link'] },
        }),
        // Last, so it reads the styles that the others add.
        starlightLookbooklet(),
      ],
    }),
  ],
});
