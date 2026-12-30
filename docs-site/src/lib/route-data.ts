import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';
import { PAGES } from '../content-sync/manifest';
import { SITE } from '../site';
import { markdownPath } from './page-markdown';

type SidebarEntry = StarlightRouteData['sidebar'][number];

const linksIn = (entries: SidebarEntry[]): Extract<SidebarEntry, { type: 'link' }>[] =>
  entries.flatMap((entry) => (entry.type === 'link' ? [entry] : linksIn(entry.entries)));

export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;

  // The sidebar of the page's kit. A page that's for both, or for neither, has none.
  const kit = PAGES.find(({ slug }) => slug === route.id)?.kit;
  const own = route.sidebar.find((entry) => entry.type === 'group' && entry.label === kit);
  route.sidebar = own?.type === 'group' ? own.entries : [];
  route.hasSidebar = Boolean(own);

  // "Previous" and "Next" go through that kit's docs. The sidebar's other links lead out of them, to
  // pages with no way on.
  const pages = linksIn(route.sidebar).filter(({ href }) => href.startsWith(`/docs/${kit}/`));
  const at = pages.findIndex(({ isCurrent }) => isCurrent);
  route.pagination = {
    prev: pages[at - 1],
    next: at < 0 ? undefined : pages[at + 1],
  };

  // Points tools at the page's Markdown version.
  const markdown = markdownPath(route.id);
  if (markdown) {
    route.head.push({
      tag: 'link',
      attrs: { rel: 'alternate', type: 'text/markdown', href: new URL(markdown, SITE).href },
    });
  }

  // The 404 page answers for every missing address, so it has none of its own, and search engines
  // leave it out.
  if (route.id === '404') {
    route.head = route.head.filter(
      ({ attrs }) => attrs?.['rel'] !== 'canonical' && attrs?.['property'] !== 'og:url',
    );
    route.head.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex, follow' } });
  }
});
