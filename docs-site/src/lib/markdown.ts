// Reads Markdown as GitHub does, and changes the addresses in it without touching the rest.
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { gfm } from 'micromark-extension-gfm';

/** The part of an mdast node that the site reads. */
export interface MdNode {
  readonly type: string;
  readonly value?: string;
  readonly url?: string;
  readonly identifier?: string;
  readonly depth?: number;
  readonly children?: readonly MdNode[];
  readonly position?: Record<'start' | 'end', { readonly offset?: number | undefined }> | undefined;
}

let known: Map<string, MdNode> | undefined;

/** Runs `work`, in which `parse` reads each text once and then gives the same tree again. */
export function parsingOnce<T>(work: () => T): T {
  known = new Map();
  try {
    return work();
  } finally {
    // The dev server goes on, and doesn't need them.
    known = undefined;
  }
}

export function parse(markdown: string): MdNode {
  const tree =
    known?.get(markdown) ??
    fromMarkdown(markdown, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] });
  known?.set(markdown, tree);
  return tree;
}

export const startOf = (node: MdNode) => node.position?.start.offset ?? 0;
export const endOf = (node: MdNode) => node.position?.end.offset ?? 0;

export function* walk(node: MdNode): Generator<MdNode> {
  yield node;
  for (const child of node.children ?? []) yield* walk(child);
}

/** An address that names its own site, or `mailto:` and the like. */
export const HAS_SCHEME = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

const HTML_COMMENT = /<!--[\s\S]*?(?:-->|$)/g;
/** What a script or a style holds, which isn't HTML. */
const HTML_RAW_TEXT = /(?<=<(script|style)\b[^>]*>)[\s\S]*?(?=<\/\1|$)/gi;
const HTML_TAG = /<[a-z](?:"[^"]*"|'[^']*'|[^"'>])*>/gi;
/** Each one of a tag in turn, so nothing in the quotes of one is taken for another. */
const HTML_ATTRIBUTE = /([^\s"'<>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

/** Each picture of a `srcset`: its address, which can have commas in it, then its size. */
const SRCSET_PICTURE = /([^\s,](?:\S*[^\s,])?)(?:,|\s[^,]*)?/g;

/** Puts spaces in place of what matches, so that the rest stays where it is. */
const blank = (html: string, pattern: RegExp) =>
  html.replace(pattern, (found) => ' '.repeat(found.length));

/** The addresses in a piece of HTML, each with its place there. An empty one is the page's own. */
function* addressesIn(html: string): Generator<{ href: string; isImage: boolean; at: number }> {
  const tags = blank(blank(html, HTML_COMMENT), HTML_RAW_TEXT).matchAll(HTML_TAG);
  for (const { 0: tag, index } of tags) {
    for (const found of tag.matchAll(HTML_ATTRIBUTE)) {
      const name = found[1]?.toLowerCase();
      const href = found[2] ?? found[3];
      if (!href || !name || !['href', 'src', 'srcset'].includes(name)) continue;
      const at = index + found.index + found[0].length - 1 - href.length;
      if (name !== 'srcset') yield { href, isImage: name === 'src', at };
      else {
        for (const picture of href.matchAll(SRCSET_PICTURE)) {
          yield { href: picture[1] ?? '', isImage: true, at: at + picture.index };
        }
      }
    }
  }
}

/**
 * Puts what `replace` returns in place of each address in links, pictures, definitions and HTML. Code
 * and comments stay as they are. `source` names the text in an error.
 */
export function replaceAddresses(
  markdown: string,
  source: string,
  replace: (href: string, isImage: boolean) => string,
): string {
  const edits: { start: number; end: number; text: string }[] = [];
  const edit = (href: string, isImage: boolean, find: () => number) => {
    const text = replace(href, isImage);
    // The text can have an address in another form than the parser gives, with `&amp;` or a backslash.
    // So look only for one that changes.
    if (text === href) return;
    const start = find();
    edits.push({ start, end: start + href.length, text });
  };

  for (const node of walk(parse(markdown))) {
    const { type, url } = node;
    const start = startOf(node);
    const written = markdown.slice(start, endOf(node));
    if (type === 'html') {
      for (const { href, isImage, at } of addressesIn(written)) {
        edit(href, isImage, () => start + at);
      }
    } else if (url && ['link', 'image', 'definition'].includes(type)) {
      const marker = type === 'definition' ? ']:' : '](';
      // A bare address has no brackets, and is its own text.
      if (type === 'link' && !written.includes(marker)) continue;
      edit(url, type === 'image', () => {
        // The text of a link can hold brackets too, so look after it.
        const text = node.children?.at(-1);
        const from = markdown.indexOf(marker, text ? endOf(text) : start);
        const at = markdown.indexOf(url, from);
        if (from < 0 || at < 0 || at >= endOf(node)) {
          throw new Error(`${source}: can't find the address ${url} in the text`);
        }
        return at;
      });
    }
  }

  let out = '';
  let end = 0;
  for (const next of edits.sort((a, b) => a.start - b.start)) {
    out += markdown.slice(end, next.start) + next.text;
    end = next.end;
  }
  return out + markdown.slice(end);
}
