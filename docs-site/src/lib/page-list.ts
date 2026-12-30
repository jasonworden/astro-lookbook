// The site's pages as lists of links to their Markdown versions, for /AGENTS.md and /llms.txt.
import { type Kit, PAGES } from '../content-sync/manifest';
import { SITE } from '../site';
import { markdownPath } from './page-markdown';
import { SITE_PAGES } from './site-pages';

const listOf = (pages: { slug: string; title: string; description: string }[]) =>
  pages
    .map(
      ({ slug, title, description }) =>
        `- [${title}](${SITE}${markdownPath(slug)}): ${description}`,
    )
    .join('\n');

const docsFor = (kit?: Kit) => listOf(PAGES.filter((page) => page.kit === kit));

export const DOCS_LIST = `${docsFor()}

### Astro and Starlight: \`astro-lookbooklet\`

${docsFor('astro')}

### VitePress: \`vitepress-lookbooklet\`

${docsFor('vitepress')}`;

export const SITE_PAGES_LIST = `${listOf(SITE_PAGES)}
- [Style guide](${SITE}/style-guide/): this site's own style guide, made with lookbooklet.`;
