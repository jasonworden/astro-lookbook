// The pages written for the site, apart from the home page and the style guide. Each one's text is in
// src/content/docs/, with the same title and description: test/built/pages.test.ts compares them.

interface SitePage {
  /** The page's address, with no slash at either end. */
  slug: string;
  /** The address of its Markdown version. */
  markdown: string;
  title: string;
  description: string;
}

export const SITE_PAGES: SitePage[] = [
  {
    slug: 'agents',
    // Not /agents.md: on a Mac's disk, that's the same file as /AGENTS.md.
    markdown: '/agents/index.md',
    title: 'Have your agent write it',
    description:
      'Have a coding agent write the style guide of your Astro, Starlight or VitePress site, from the colors, type and parts that it really uses.',
  },
  {
    slug: 'theme-authors',
    markdown: '/theme-authors.md',
    title: 'Show your whole theme on one page',
    description:
      'For authors of Astro, Starlight and VitePress themes: put a style guide on your demo site, so people see every part in light and dark.',
  },
  {
    slug: 'examples',
    markdown: '/examples.md',
    title: 'Examples',
    description:
      'Style guides made with lookbooklet: three real sites, and four demo sites with their code.',
  },
];
