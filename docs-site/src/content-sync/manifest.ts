// The docs pages, and the file in the repository that each one is made from.

export type Kit = 'astro' | 'vitepress';

export interface PageEntry {
  /** The file, from the repository's root. */
  source: string;
  /** The `##` sections to take, in this order. Without it, the page is the whole file. */
  sections?: string[];
  /** The page's address, with no slash at either end. */
  slug: string;
  /** The page's heading, and its name in the sidebar. The file can have another. */
  title: string;
  /**
   * For the browser's tab, search results and shared links, where nothing else says which kit the
   * page is about. Without it, they show `title`.
   */
  browserTitle?: string;
  /** For search results: one sentence. */
  description: string;
  /** Whose docs it's in. Each page is in one kit's, so that it has their sidebar. */
  kit: Kit;
  /** Where it is in its kit's sidebar. */
  group: 'Start' | 'Guides' | 'More';
}

const README_SECTIONS = ['Install', 'A complete page', 'The basics'];

/** The command is for both kits, so its page is in the docs of each. */
const COMMAND = {
  source: 'packages/lookbooklet/README.md',
  title: 'The command',
  group: 'Start',
} as const;

/** Within a group, the order here is the sidebar's. */
export const PAGES: PageEntry[] = [
  {
    source: 'packages/astro/README.md',
    sections: README_SECTIONS,
    slug: 'docs/astro',
    title: 'Getting started',
    browserTitle: 'Getting started with Astro',
    description:
      'Add a style guide page to an Astro site: install the kit, write one complete page and learn the basics.',
    kit: 'astro',
    group: 'Start',
  },
  {
    ...COMMAND,
    slug: 'docs/astro/init',
    browserTitle: 'The command for an Astro site',
    description:
      'What npx lookbooklet init writes in an Astro or Starlight site, and every option that it takes.',
    kit: 'astro',
  },
  {
    source: 'packages/astro/docs/starlight.md',
    slug: 'docs/astro/starlight',
    title: 'On a Starlight site',
    description:
      "Add a style guide page to a Starlight site, with the plugin that brings Starlight's colors and fonts to it.",
    kit: 'astro',
    group: 'Start',
  },
  {
    source: 'packages/astro/docs/components.md',
    slug: 'docs/astro/components',
    title: 'What goes on the page',
    browserTitle: 'What goes on an Astro style guide page',
    description:
      'Every part of an Astro style guide page and its props: groups, stories, contrast badges, palettes and color tables.',
    kit: 'astro',
    group: 'Guides',
  },
  {
    source: 'packages/astro/docs/themes.md',
    slug: 'docs/astro/themes',
    title: 'Themes',
    browserTitle: 'Themes on an Astro site',
    description:
      "Show each example in your Astro site's light and dark themes, or in the only theme that it has.",
    kit: 'astro',
    group: 'Guides',
  },
  {
    source: 'packages/astro/docs/styling.md',
    slug: 'docs/astro/styling',
    title: 'Colors, fonts and CSS',
    browserTitle: 'Colors, fonts and CSS on an Astro site',
    description:
      "Give an Astro style guide page your own colors and fonts, and keep your CSS and the kit's apart.",
    kit: 'astro',
    group: 'Guides',
  },
  {
    source: 'packages/astro/docs/limits.md',
    slug: 'docs/astro/limits',
    title: 'Known limits',
    browserTitle: 'Known limits of the Astro kit',
    description:
      "What the Astro kit can't do yet, what isn't tested, and which browsers a style guide page needs.",
    kit: 'astro',
    group: 'Guides',
  },
  {
    source: 'packages/astro/docs/migrating.md',
    slug: 'docs/astro/migrating',
    title: 'Moving from astro-lookbook',
    description:
      'Move a site from the astro-lookbook package to astro-lookbooklet, which is its new name.',
    kit: 'astro',
    group: 'More',
  },
  {
    source: 'packages/vitepress/README.md',
    sections: README_SECTIONS,
    slug: 'docs/vitepress',
    title: 'Getting started',
    browserTitle: 'Getting started with VitePress',
    description:
      'Add a style guide page to a VitePress site: install the kit, write one complete page and learn the basics.',
    kit: 'vitepress',
    group: 'Start',
  },
  {
    ...COMMAND,
    slug: 'docs/vitepress/init',
    browserTitle: 'The command for a VitePress site',
    description:
      'What npx lookbooklet init writes in a VitePress site, and every option that it takes.',
    kit: 'vitepress',
  },
  {
    source: 'packages/vitepress/docs/components.md',
    slug: 'docs/vitepress/components',
    title: 'What goes on the page',
    browserTitle: 'What goes on a VitePress style guide page',
    description:
      'Every part of a VitePress style guide page and its props: groups, stories, contrast badges, palettes and color tables.',
    kit: 'vitepress',
    group: 'Guides',
  },
  {
    source: 'packages/vitepress/docs/themes.md',
    slug: 'docs/vitepress/themes',
    title: 'Themes',
    browserTitle: 'Themes on a VitePress site',
    description:
      "Show each example in your VitePress site's light and dark themes, or in the only theme that it has.",
    kit: 'vitepress',
    group: 'Guides',
  },
  {
    source: 'packages/vitepress/docs/styling.md',
    slug: 'docs/vitepress/styling',
    title: 'Colors, fonts and CSS',
    browserTitle: 'Colors, fonts and CSS on a VitePress site',
    description:
      "Give a VitePress style guide page your own colors and fonts, and keep your CSS and the kit's apart.",
    kit: 'vitepress',
    group: 'Guides',
  },
  {
    source: 'packages/vitepress/docs/limits.md',
    slug: 'docs/vitepress/limits',
    title: 'Known limits',
    browserTitle: 'Known limits of the VitePress kit',
    description:
      "What the VitePress kit can't do yet, what isn't tested, and which browsers a style guide page needs.",
    kit: 'vitepress',
    group: 'Guides',
  },
];

/** The docs page at an address, with no slash at either end, or nothing for another page. */
export const pageOf = (slug: string) => PAGES.find((page) => page.slug === slug);

export const KIT_NAMES: Record<Kit, string> = { astro: 'Astro', vitepress: 'VitePress' };

/** The address of each kit's first page. */
export const FIRST_PAGE: Record<Kit, string> = {
  astro: '/docs/astro/',
  vitepress: '/docs/vitepress/',
};

/** Where "Docs" leads from the page at `pathname`: to the docs of its kit, or to Astro's if it isn't in the docs. */
export const docsFrom = (pathname: string) =>
  FIRST_PAGE[pageOf(pathname.replace(/^\/|\/$/g, ''))?.kit ?? 'astro'];

/** The address of the same page in `kit`'s docs, or of that kit's first page if it has none. */
export function twin(slug: string, kit: Kit): string {
  const wanted = slug.replace(/^docs\/(astro|vitepress)(?=\/|$)/, `docs/${kit}`);
  return pageOf(wanted)?.kit === kit ? `/${wanted}/` : FIRST_PAGE[kit];
}

type SidebarItem = { label: string } & ({ slug: string } | { link: string });

export interface SidebarGroup {
  label: string;
  items: SidebarItem[];
}

/** A kit's sidebar, for Starlight's config: its docs, and links to the site's other pages. */
export function sidebar(kit: Kit): SidebarGroup[] {
  const pages = (group: PageEntry['group']): SidebarItem[] =>
    PAGES.filter((page) => page.kit === kit && page.group === group).map(({ title, slug }) => ({
      label: title,
      slug,
    }));
  const [gettingStarted, command, ...others] = pages('Start');
  return [
    {
      label: 'Start',
      items: [
        ...[gettingStarted, command].filter((item) => item !== undefined),
        { label: 'Let an agent write it', link: '/agents/' },
        ...others,
      ],
    },
    { label: 'Guides', items: pages('Guides') },
    {
      label: 'More',
      items: [
        ...pages('More'),
        { label: 'For theme authors', link: '/theme-authors/' },
        { label: 'Examples', link: '/examples/' },
        { label: 'Style guide', link: '/style-guide/' },
      ],
    },
  ];
}
