// Reads Markdown as GitHub does, and changes the addresses in it without touching the rest.
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { gfm } from 'micromark-extension-gfm';

/** The part of an mdast node that the site reads. */
export interface MdNode {
  type: string;
  value?: string;
  url?: string;
  identifier?: string;
  depth?: number;
  children?: MdNode[];
  position?: Record<'start' | 'end', { offset?: number | undefined }> | undefined;
}

export const parse = (markdown: string): MdNode =>
  fromMarkdown(markdown, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] });

export const startOf = (node: MdNode) => node.position?.start.offset ?? 0;
export const endOf = (node: MdNode) => node.position?.end.offset ?? 0;

export function* walk(node: MdNode): Generator<MdNode> {
  yield node;
  for (const child of node.children ?? []) yield* walk(child);
}

/** An address that names its own site, or `mailto:` and the like. */
export const HAS_SCHEME = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

const HTML_COMMENT = /<!--[\s\S]*?(?:-->|$)/g;
const HTML_ADDRESS = /(?<![\w:-])(href|src)\s*=\s*(["'])(.*?)\2/gi;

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
      const tags = written.replace(HTML_COMMENT, (comment) => ' '.repeat(comment.length));
      for (const { 0: all, 1: name, 3: href = '', index } of tags.matchAll(HTML_ADDRESS)) {
        const at = start + index + all.length - 1 - href.length;
        edit(href, name?.toLowerCase() === 'src', () => at);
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
