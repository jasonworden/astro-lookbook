import { type RehypePlugin, unified } from '@astrojs/markdown-remark';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightLookbooklet from 'astro-lookbooklet/starlight';
import starlightLinksValidator from 'starlight-links-validator';
import starlightLlmsTxt from 'starlight-llms-txt';
import { contentSync } from './src/content-sync/integration';
import { FIRST_PAGE, sidebar } from './src/content-sync/manifest';
import { CODE_THEME } from './src/lib/code-theme';
import { rehypeExternalLinks } from './src/lib/rehype-external-links';
import { SITE, SITE_NAME } from './src/site';

const DESCRIPTION =
  "A style guide page for your Astro or VitePress site, with your site's own colors, type and buttons.";

const SHARE_CARD = {
  url: `${SITE}/og-card.png`,
  alt: 'The lookbooklet logo, with the words "A style guide for your Astro or VitePress site."',
};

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
      customCss: [
        '@fontsource-variable/gabarito/wght.css',
        '@fontsource-variable/figtree/wght.css',
        '@fontsource-variable/jetbrains-mono/wght.css',
        './src/styles/theme.css',
        './src/styles/content.css',
        './src/styles/header.css',
        './src/styles/sidebar.css',
        './src/styles/search.css',
        './src/styles/footer.css',
        './src/styles/no-javascript.css',
      ],
      components: {
        Footer: './src/components/Footer.astro',
        Head: './src/components/Head.astro',
        Header: './src/components/Header.astro',
        Hero: './src/components/Hero.astro',
        PageTitle: './src/components/PageTitle.astro',
        Search: './src/components/Search.astro',
        Sidebar: './src/components/Sidebar.astro',
        ThemeProvider: './src/components/ThemeProvider.astro',
      },
      head: [
        { tag: 'link', attrs: { rel: 'icon', href: '/favicon.ico', sizes: '32x32' } },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' } },
        { tag: 'link', attrs: { rel: 'manifest', href: '/site.webmanifest' } },
        { tag: 'meta', attrs: { name: 'theme-color', content: '#ffd02e' } },
        { tag: 'meta', attrs: { property: 'og:image', content: SHARE_CARD.url } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: SHARE_CARD.alt } },
      ],
      expressiveCode: {
        themes: [CODE_THEME],
        // One command needs no window drawn around it.
        defaultProps: { overridesByLang: { 'bash,sh': { frame: 'none' } } },
        styleOverrides: {
          borderColor: 'var(--lb-code-line)',
          borderRadius: 'var(--lb-radius-big)',
          codeBackground: 'var(--lb-code)',
          codeFontFamily: 'var(--lb-mono)',
          codeFontSize: '0.90625rem',
          codeLineHeight: '1.75',
          codePaddingBlock: '1.0625rem',
          codePaddingInline: '1.25rem',
          focusBorder: 'var(--lb-yellow)',
          uiFontFamily: 'var(--lb-mono)',
          uiFontSize: '0.875rem',
          uiPaddingInline: '1.25rem',
          frames: {
            editorActiveTabBackground: 'var(--lb-code)',
            editorActiveTabForeground: '#b3aa9a',
            editorActiveTabIndicatorTopColor: 'transparent',
            editorActiveTabIndicatorBottomColor: 'transparent',
            editorTabBarBackground: 'var(--lb-code)',
            editorTabBarBorderColor: 'var(--lb-code-line)',
            editorTabBarBorderBottomColor: 'transparent',
            frameBoxShadowCssValue: 'none',
            inlineButtonForeground: '#f5f1e8',
            inlineButtonBorder: 'transparent',
          },
        },
      },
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
          // The "Section titled" link beside each heading, and buttons: "Copy" would end a command.
          customSelectors: { all: ['.sl-anchor-link', 'button'] },
        }),
        // Last, so it reads the styles that the others add.
        starlightLookbooklet(),
      ],
    }),
  ],
});
