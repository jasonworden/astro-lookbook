import { SITE } from '../site';

/** What each page has in its `<head>`: the icons, and the card that shows where a link is shared. */
export const HEAD_TAGS = [
  { tag: 'link', attrs: { rel: 'icon', href: '/favicon.ico', sizes: '32x32' } },
  { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' } },
  { tag: 'link', attrs: { rel: 'manifest', href: '/site.webmanifest' } },
  // The header's violet, for the browser's own bar on a phone.
  { tag: 'meta', attrs: { name: 'theme-color', content: '#7a3ee0' } },
  { tag: 'meta', attrs: { property: 'og:image', content: `${SITE}/og-card.png` } },
  { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
  { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
  {
    tag: 'meta',
    attrs: {
      property: 'og:image:alt',
      content:
        'The lookbooklet logo, with the words "A style guide for your Astro or VitePress site."',
    },
  },
] satisfies { tag: 'link' | 'meta'; attrs: Record<string, string> }[];
