import { SITE } from '../site';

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
 * A code block, code in a line, or the address of a link to this site (`](/docs/`, `[a]: /docs/`).
 * The code comes first, so an address inside it isn't taken for a link.
 */
const CODE_OR_LINK =
  /^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\1|(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\2(?!`)|(\]\(|^\[[^\]\n]+\]: +)((?:\/(?!\/)|#)[^)\s]*)/gm;

/**
 * A page as one Markdown document: the title, the description, then the text. Links to this site are
 * absolute, so they work once the text is out of the page.
 */
export function pageMarkdown({ id, body = '', data }: Page): string {
  const address = new URL(`/${id}/`, SITE);
  const text = body.replace(
    CODE_OR_LINK,
    (match, _fence, _ticks, before?: string, href?: string) =>
      before && href ? before + new URL(href, address).href : match,
  );
  return `${[`# ${data.title}`, data.description && `> ${data.description}`, text.trim()]
    .filter(Boolean)
    .join('\n\n')}\n`;
}
