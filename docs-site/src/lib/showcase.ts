// Style guides to look at: those of three real sites, and the four demos under /examples/, which
// scripts/demos.mjs builds. src/components/ has their pictures.
import { REPO } from '../site';

interface RealSite {
  name: string;
  /** The address of its style guide. */
  href: string;
  /** The name of an icon. */
  kind: 'astro' | 'starlight' | 'vitepress';
  /** What it's made with. */
  label: string;
}

export const REAL_SITES: RealSite[] = [
  {
    name: 'jasonworden.com',
    href: 'https://jasonworden.com/style-guide/',
    kind: 'astro',
    label: 'Astro',
  },
  {
    name: 'mermaidlint.com',
    href: 'https://mermaidlint.com/style-guide/',
    kind: 'starlight',
    label: 'Starlight',
  },
  {
    name: 'Mermaid Scenes',
    href: 'https://merfolk-scenes.jasonworden.com/style-guide',
    kind: 'vitepress',
    label: 'VitePress',
  },
];

export interface DemoSite {
  /** Its folder in /examples/ on this site. */
  name: 'astro' | 'starlight' | 'vitepress' | 'one-theme';
  /** Its folder in the repository's examples/. */
  from: string;
  kind: RealSite['kind'];
  label: string;
  line: string;
}

export const DEMO_SITES: DemoSite[] = [
  {
    name: 'astro',
    from: 'basic',
    kind: 'astro',
    label: 'Astro',
    line: 'A shop that sells sunscreen to vampires.',
  },
  {
    name: 'starlight',
    from: 'starlight',
    kind: 'starlight',
    label: 'Starlight',
    line: 'A style guide on a docs site, with Starlight’s own button and card.',
  },
  {
    name: 'vitepress',
    from: 'vitepress',
    kind: 'vitepress',
    label: 'VitePress',
    line: 'The same parts as the Astro demo, made in Vue.',
  },
  {
    name: 'one-theme',
    from: 'one-theme',
    kind: 'astro',
    label: 'Only dark',
    line: 'Star parties, on an Astro site with one theme.',
  },
];

/** What each framework is for, in a few words. */
export const ABOUT_KIND: Record<RealSite['kind'], string> = {
  astro: 'Blogs, portfolios, marketing sites',
  starlight: 'Docs sites, built on Astro (like this one!)',
  vitepress: 'Docs sites, built on Vue',
};

/** One demo for each kind of site. */
export const KIT_DEMOS = DEMO_SITES.filter(({ name, kind }) => name === kind);

/** The addresses of a demo: the site, its style guide, and its code. */
export const demoLinks = ({ name, from }: DemoSite) => ({
  open: `/examples/${name}/`,
  guide: `/examples/${name}/style-guide/`,
  code: `${REPO}/tree/main/examples/${from}`,
});
