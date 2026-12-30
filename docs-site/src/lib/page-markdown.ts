import { pageOf } from '../content-sync/manifest';
import { SITE } from '../site';
import { mdxToMarkdown } from './component-markdown';
import { HAS_SCHEME, replaceAddresses } from './markdown';
import { SITE_PAGES } from './site-pages';

/** The part of an entry of the `docs` collection that this file reads. */
interface Page {
  id: string;
  filePath?: string | undefined;
  body?: string | undefined;
  data: { title: string; description?: string | undefined };
}

/**
 * The address of a page's Markdown version: `/docs/astro/themes/` has `/docs/astro/themes.md`. The home
 * page and the 404 page have none.
 */
export function markdownPath(id: string): string | undefined {
  if (pageOf(id)) return `/${id}.md`;
  return SITE_PAGES.find(({ slug }) => slug === id)?.markdown;
}

/**
 * A page as one Markdown document: the title, the description, then the text. Links to this site are
 * absolute, so they work once the text is out of the page.
 */
export function pageMarkdown({ id, filePath = `${id}.md`, body = '', data }: Page): string {
  const address = new URL(`/${id}/`, SITE);
  const markdown = filePath.endsWith('.mdx') ? mdxToMarkdown(body, filePath) : body;
  const text = replaceAddresses(markdown, filePath, (href) =>
    HAS_SCHEME.test(href) ? href : new URL(href, address).href,
  );
  return `${[`# ${data.title}`, data.description && `> ${data.description}`, text.trim()]
    .filter(Boolean)
    .join('\n\n')}\n`;
}
