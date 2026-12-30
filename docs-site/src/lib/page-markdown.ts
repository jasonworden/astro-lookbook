import { SITE } from '../site';
import { HAS_SCHEME, replaceAddresses } from './markdown';

/** The part of an entry of the `docs` collection that this file reads. */
interface Page {
  id: string;
  body?: string | undefined;
  data: { title: string; description?: string | undefined };
}

/**
 * The address of a docs page's Markdown version: `/docs/astro/themes/` has `/docs/astro/themes.md`.
 * The other pages have none.
 */
export function markdownPath(id: string): string | undefined {
  return id.startsWith('docs/') ? `/${id}.md` : undefined;
}

/**
 * A page as one Markdown document: the title, the description, then the text. Links to this site are
 * absolute, so they work once the text is out of the page.
 */
export function pageMarkdown({ id, body = '', data }: Page): string {
  const address = new URL(`/${id}/`, SITE);
  const text = replaceAddresses(body, `${id}.md`, (href) =>
    HAS_SCHEME.test(href) ? href : new URL(href, address).href,
  );
  return `${[`# ${data.title}`, data.description && `> ${data.description}`, text.trim()]
    .filter(Boolean)
    .join('\n\n')}\n`;
}
