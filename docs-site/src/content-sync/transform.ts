// Turns a file of the repository into the text of a docs page: it takes the sections that the page
// needs, and points each link at the page made from the file that it names, or at GitHub. A link that
// leads nowhere stops the build. From mermaidlint.com's docs (jasonworden/mermaid-lint).
import { existsSync, readFileSync, statSync } from 'node:fs';
import { posix } from 'node:path';
import GithubSlugger from 'github-slugger';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { gfm } from 'micromark-extension-gfm';
import { REPO } from '../site';
import { PAGES, type PageEntry } from './manifest';

/** The part of an mdast node that this file reads. */
interface MdNode {
  type: string;
  value?: string;
  url?: string;
  depth?: number;
  children?: MdNode[];
  position?: Record<'start' | 'end', { offset?: number | undefined }> | undefined;
}

const parse = (markdown: string): MdNode =>
  fromMarkdown(markdown, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] });

const startOf = (node: MdNode) => node.position?.start.offset ?? 0;
const endOf = (node: MdNode) => node.position?.end.offset ?? 0;

/** A node's text without its markup. GitHub and Starlight make a heading's id from it. */
const textOf = (node: MdNode): string =>
  node.children ? node.children.map(textOf).join('') : (node.value ?? '');

function* walk(node: MdNode): Generator<MdNode> {
  yield node;
  for (const child of node.children ?? []) yield* walk(child);
}

/** The named `##` sections, one after the other. */
function takeSections(markdown: string, titles: string[], source: string): string {
  const headings = (parse(markdown).children ?? []).filter(
    ({ type, depth }) => type === 'heading' && depth === 2,
  );
  const sections = titles.map((title) => {
    const at = headings.findIndex((heading) => textOf(heading) === title);
    const [heading, next] = headings.slice(at, at + 2);
    if (at < 0 || !heading) throw new Error(`${source}: there is no section "${title}"`);
    return markdown.slice(startOf(heading), next && startOf(next)).trim();
  });
  return `${sections.join('\n\n')}\n`;
}

/** The text after the `#` title, which the page has already. A README has the logo above it. */
function dropTitle(markdown: string): string {
  const title = parse(markdown).children?.find(
    ({ type, depth }) => type === 'heading' && depth === 1,
  );
  return title ? markdown.slice(endOf(title)).trimStart() : markdown;
}

const bodyOf = (markdown: string, page: PageEntry) =>
  page.sections ? takeSections(markdown, page.sections, page.source) : dropTitle(markdown);

/** The id of each heading. */
function anchorsOf(markdown: string): Set<string> {
  const slugger = new GithubSlugger();
  const headings = [...walk(parse(markdown))].filter(({ type }) => type === 'heading');
  return new Set(headings.map((heading) => slugger.slug(textOf(heading))));
}

/** `https://github.com/…/blob/main/<file>`, which a README uses because npm shows it too. */
const ON_GITHUB = new RegExp(`^${REPO}/(?:blob|tree)/main/`);
const ELSEWHERE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

/**
 * Where `href`, in the file of `page`, leads from the site. `markdown` is that file's text, and
 * `isImage` is for a picture, which GitHub serves from another address than its page about the file.
 */
function resolveLink(
  href: string,
  page: PageEntry,
  markdown: string,
  repoRoot: string,
  isImage: boolean,
): string {
  const fromRoot = ON_GITHUB.test(href);
  if (!fromRoot && ELSEWHERE.test(href)) return href;

  const [path = '', anchor] = href.replace(ON_GITHUB, '').split('#');
  const folder = fromRoot ? '' : posix.dirname(page.source);
  const file = path === '' ? page.source : posix.join(folder, path).replace(/\/$/, '');
  const onDisk = posix.join(repoRoot, file);
  // A path from the root of a domain leads nowhere on GitHub, where people read these files too.
  if (path.startsWith('/') || file.startsWith('..') || !existsSync(onDisk)) {
    throw new Error(`${page.source}: the link ${href} leads to no file`);
  }

  const target = PAGES.find(({ source }) => source === file);
  if (!target) {
    const view = statSync(onDisk).isDirectory() ? 'tree' : isImage ? 'raw' : 'blob';
    return `${REPO}/${view}/main/${file}${anchor ? `#${anchor}` : ''}`;
  }

  const address = `/${target.slug}/`;
  if (!anchor) return address;
  const text = target === page ? markdown : readFileSync(onDisk, 'utf8');
  if (anchorsOf(bodyOf(text, target)).has(anchor)) {
    return target === page ? `#${anchor}` : `${address}#${anchor}`;
  }
  // The rest of a README isn't on the site, such as its list of the docs. The page made from it is
  // the kit's first, whose sidebar has the same list.
  if (target.sections && anchorsOf(text).has(anchor)) return address;
  throw new Error(`${page.source}: the link ${href} leads to no heading`);
}

/** An address in HTML, which Markdown can have. */
const HTML_ADDRESS = /(?<=[\s"'](?:href|src)=(["']))[^"']+(?=\1)/g;

/** The addresses in the text, each with its place. */
function* addresses(body: string, source: string) {
  for (const node of walk(parse(body))) {
    const start = startOf(node);
    const written = body.slice(start, endOf(node));
    if (node.type === 'html') {
      for (const match of written.matchAll(HTML_ADDRESS)) {
        const isImage = /src=["']$/.test(written.slice(0, match.index));
        yield { href: match[0], start: start + match.index, isImage };
      }
    } else if (node.url && ['link', 'image', 'definition'].includes(node.type)) {
      const marker = node.type === 'definition' ? ']:' : '](';
      // A bare address has no brackets, and is its own text.
      if (node.type === 'link' && !written.includes(marker)) continue;
      // The text of a link can hold brackets too, so look after it.
      const text = node.children?.at(-1);
      const from = body.indexOf(marker, text ? endOf(text) : start);
      const at = body.indexOf(node.url, from);
      if (from < 0 || at < 0 || at >= endOf(node)) {
        throw new Error(`${source}: can't find the address ${node.url} in the text`);
      }
      yield { href: node.url, start: at, isImage: node.type === 'image' };
    }
  }
}

/** The text of `page`, from `markdown`, the text of its file. */
export function renderPage(markdown: string, page: PageEntry, repoRoot: string): string {
  const body = bodyOf(markdown, page);
  let out = '';
  let end = 0;
  const found = [...addresses(body, page.source)].sort((a, b) => a.start - b.start);
  for (const { href, start, isImage } of found) {
    out += body.slice(end, start) + resolveLink(href, page, markdown, repoRoot, isImage);
    end = start + href.length;
  }
  return out + body.slice(end);
}
