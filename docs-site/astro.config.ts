import { type RehypePlugin, unified } from '@astrojs/markdown-remark';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightLookbooklet from 'astro-lookbooklet/starlight';
import starlightLinksValidator from 'starlight-links-validator';
import starlightLlmsTxt from 'starlight-llms-txt';
import { contentSync } from './src/content-sync/integration';
import { FIRST_PAGE, sidebar } from './src/content-sync/manifest';
import { CODE, CODE_THEME } from './src/lib/code-theme';
import { HEAD_TAGS } from './src/lib/head-tags';
import { DOCS_LIST, SITE_PAGES_LIST } from './src/lib/page-list';
import { rehypeExternalLinks } from './src/lib/rehype-external-links';
import { DEMO_SITES, demoLinks } from './src/lib/showcase';
import { DESCRIPTION, SITE, SITE_NAME } from './src/site';

export default defineConfig({
  site: SITE,
  // The command's page was at /docs/init/ when the site opened.
  redirects: { '/docs': FIRST_PAGE.astro, '/docs/init': '/docs/astro/init/' },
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
        './src/styles/theme-switch.css',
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
        MarkdownContent: './src/components/MarkdownContent.astro',
        PageTitle: './src/components/PageTitle.astro',
        TableOfContents: './src/components/TableOfContents.astro',
        Search: './src/components/Search.astro',
        Sidebar: './src/components/Sidebar.astro',
        ThemeProvider: './src/components/ThemeProvider.astro',
      },
      head: HEAD_TAGS,
      expressiveCode: {
        themes: [CODE_THEME],
        // One command needs no window drawn around it. src/styles/content.css puts a `$` before it.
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
            editorActiveTabForeground: CODE.comment,
            editorActiveTabIndicatorTopColor: 'transparent',
            editorActiveTabIndicatorBottomColor: 'transparent',
            editorTabBarBackground: 'var(--lb-code)',
            editorTabBarBorderColor: 'var(--lb-code-line)',
            editorTabBarBorderBottomColor: 'transparent',
            frameBoxShadowCssValue: 'none',
            inlineButtonForeground: CODE.text,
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
        starlightLinksValidator({
          // The demos are built after this looks. test/built/links.test.ts checks these.
          exclude: DEMO_SITES.flatMap((demo) => [demoLinks(demo).open, demoLinks(demo).guide]),
        }),
        // /llms.txt, /llms-full.txt and /llms-small.txt.
        starlightLlmsTxt({
          description: DESCRIPTION,
          details: [
            `[skill.md](${SITE}/skill.md) tells an agent how to build the style guide of a site that's designed already, and [fix-gaps.md](${SITE}/fix-gaps.md) how to fix what that guide lists as known gaps.`,
            '## Docs',
            DOCS_LIST,
            '## The other pages',
            SITE_PAGES_LIST,
          ].join('\n\n'),
          promote: ['docs/astro', 'docs/astro/**', 'docs/vitepress', 'docs/vitepress/**'],
          customSets: [
            {
              label: 'Astro',
              description: 'the docs for Astro and Starlight sites',
              paths: ['docs/astro', 'docs/astro/**'],
            },
            {
              label: 'VitePress',
              description: 'the docs for VitePress sites',
              paths: ['docs/vitepress', 'docs/vitepress/**'],
            },
          ],
          // The "Section titled" link beside each heading, a page's title, which this adds by itself,
          // and what's only for a screen: buttons that copy, what they say, and pictures.
          customSelectors: {
            all: ['.sl-anchor-link', 'h1', 'button', '[role="status"]', 'picture'],
          },
        }),
        // Last, so it reads the styles that the others add.
        starlightLookbooklet(),
      ],
    }),
  ],
});
