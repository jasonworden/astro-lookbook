// The files on the home page: a site of each kind, with what `npx lookbooklet init` adds to it.
// test/home-copy.test.ts runs the command's own code on the same files.

/** A file, or a folder with `/` at its end. */
export interface Entry {
  /** From the site's folder. */
  path: string;
  isAdded?: true;
}

export interface FileList {
  kind: 'astro' | 'starlight' | 'vitepress';
  label: string;
  /** What the site's package.json has, which is how the command knows its kind. */
  uses: string[];
  entries: Entry[];
  /** What's left to do. Code is between backticks. */
  note: string;
}

const ADD_PLUGIN = 'Then add the plugin. The command prints the lines.';

export const FILE_LISTS: FileList[] = [
  {
    kind: 'astro',
    label: 'Astro',
    uses: ['astro'],
    entries: [
      { path: 'src/' },
      { path: 'src/pages/' },
      { path: 'src/pages/index.astro' },
      { path: 'src/pages/blog.astro' },
      { path: 'src/pages/style-guide.astro', isAdded: true },
      { path: 'astro.config.mjs' },
      { path: 'package.json' },
    ],
    note: 'Start your site and open `/style-guide/`.',
  },
  {
    kind: 'starlight',
    label: 'Starlight',
    uses: ['astro', '@astrojs/starlight'],
    entries: [
      { path: 'src/' },
      { path: 'src/content/docs/' },
      { path: 'src/content/docs/index.mdx' },
      { path: 'src/pages/' },
      { path: 'src/pages/style-guide.astro', isAdded: true },
      { path: 'astro.config.mjs' },
      { path: 'package.json' },
    ],
    note: ADD_PLUGIN,
  },
  {
    kind: 'vitepress',
    label: 'VitePress',
    uses: ['vitepress'],
    entries: [
      { path: 'index.md' },
      { path: 'style-guide.md', isAdded: true },
      { path: '.vitepress/' },
      { path: '.vitepress/config.mts' },
      { path: '.vitepress/theme/index.ts', isAdded: true },
      { path: '.vitepress/theme/StyleGuidePage.vue', isAdded: true },
      { path: 'package.json' },
    ],
    note: ADD_PLUGIN,
  },
];

/** The same entries, each with its name in the folder that it's listed under, and how deep that is. */
export function treeOf(entries: Entry[]) {
  const folders = entries.map(({ path }) => path).filter((path) => path.endsWith('/'));
  return entries.map((entry) => {
    const around = folders.filter((path) => path !== entry.path && entry.path.startsWith(path));
    return { ...entry, name: entry.path.slice(around.at(-1)?.length ?? 0), depth: around.length };
  });
}
