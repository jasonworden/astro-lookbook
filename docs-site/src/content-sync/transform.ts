// Turns a file of the repository into the text of a docs page: it takes the sections that the page
// needs, and points each link at the page made from the file that it names, or at GitHub. A link that
// leads nowhere stops the build. From mermaidlint.com's docs (jasonworden/mermaid-lint).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { posix } from 'node:path';
import GithubSlugger from 'github-slugger';
import {
  endOf,
  HAS_SCHEME,
  type MdNode,
  parse,
  replaceAddresses,
  startOf,
  walk,
} from '../lib/markdown';
import { REPO } from '../site';
import { PAGES, type PageEntry } from './manifest';

/** A node's text without its markup. GitHub and Starlight make a heading's id from it. */
function textOf(node: MdNode): string {
  if (node.type === 'html') return '';
  return node.children ? node.children.map(textOf).join('') : (node.value ?? '');
}

/**
 * The line at the top of a guide, which leads people on GitHub back to the list of guides. Here the
 * page is among them already, and search would show the line as the page's text.
 */
function partOfLine(source: string): string | undefined {
  const [, kit] = /^packages\/([^/]+)\/docs\//.exec(source) ?? [];
  return kit && `Part of the [${kit}-lookbooklet docs](../README.md#docs).`;
}

/** The parts of the file that the page takes, in the page's order. */
function partsOf(markdown: string, page: PageEntry): { start: number; end: number }[] {
  const top = parse(markdown).children ?? [];
  if (!page.sections) {
    // After the `#` title, which the page has already. A README has the logo above it.
    const title = top.findIndex(({ type, depth }) => type === 'heading' && depth === 1);
    const line = partOfLine(page.source);
    const next = top[title + 1];
    if (line && (!next || markdown.slice(startOf(next), endOf(next)) !== line)) {
      throw new Error(`${page.source}: its first line isn't "${line}"`);
    }
    const last = line ? next : top[title];
    const start = last ? endOf(last) : 0;
    const blankLines = /^(?:[ \t]*\r?\n)*/.exec(markdown.slice(start))?.[0] ?? '';
    return [{ start: start + blankLines.length, end: markdown.length }];
  }
  const headings = top.filter(({ type, depth }) => type === 'heading' && depth === 2);
  return page.sections.map((title) => {
    const at = headings.findIndex((heading) => textOf(heading) === title);
    const heading = headings[at];
    if (!heading) throw new Error(`${page.source}: there is no section "${title}"`);
    const next = headings[at + 1];
    return { start: startOf(heading), end: next ? startOf(next) : markdown.length };
  });
}

/** What starts the labels of each kind of node: a link and a footnote can have the same name. */
const DEFINITIONS: Record<string, string> = { definition: '', footnoteDefinition: '^' };
const REFERENCES: Record<string, string> = {
  linkReference: '',
  imageReference: '',
  footnoteReference: '^',
};

/** The label of a node of one of those kinds. */
function labelOf({ type, identifier }: MdNode, kinds: Record<string, string>): string | undefined {
  const start = kinds[type];
  return start === undefined || !identifier ? undefined : start + identifier;
}

/**
 * The definitions in the text, of links (`[label]: address`) and footnotes (`[^label]: text`), by
 * label. The first of two with one label counts.
 */
function definitionsIn(markdown: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const node of walk(parse(markdown))) {
    const label = labelOf(node, DEFINITIONS);
    if (label === undefined || found.has(label)) continue;
    found.set(label, markdown.slice(startOf(node), endOf(node)));
  }
  return found;
}

/** Stops at `[text][label]` with no definition, which would come out as it's written. */
function checkReferences(markdown: string, source: string): void {
  for (const { children = [] } of walk(parse(markdown))) {
    // A link's text can have code or bold in it, which are nodes of their own.
    const text = children
      .map((child) => {
        const written = markdown.slice(startOf(child), endOf(child));
        return child.type === 'text' ? written : written.replace(/[[\]]/g, ' ');
      })
      .join('');
    const link = /(?<!\\)\[[^[\]]+\]\[[^[\]]*\]/.exec(text)?.[0];
    if (link) throw new Error(`${source}: the link ${link} has no definition`);
  }
}

/** The page's parts, and the definitions that they use from the rest of the file. */
function bodyOf(markdown: string, page: PageEntry): string {
  const parts = partsOf(markdown, page).map(({ start, end }) =>
    markdown.slice(start, end).trimEnd(),
  );
  const body = `${parts.join('\n\n')}\n`;

  const own = definitionsIn(body);
  const others = [...definitionsIn(markdown)].filter(([label]) => !own.has(label));
  // Only with its definition does the parser take a reference for one.
  const complete = withDefinitions(body, others);
  checkReferences(complete, page.source);
  const used = new Set([...walk(parse(complete))].map((node) => labelOf(node, REFERENCES)));
  return withDefinitions(
    body,
    others.filter(([label]) => used.has(label)),
  );
}

/** Each in a block of its own, because a line right after a footnote goes on with it. */
const withDefinitions = (body: string, definitions: [label: string, text: string][]) =>
  [body, ...definitions.map(([, text]) => `${text}\n`)].join('\n');

/**
 * The id that GitHub gives each heading of the file, and the one it has on the page, or nothing if it
 * isn't there. They differ when two headings have the same text and the page takes only the second.
 */
function headingIds(markdown: string, page: PageEntry): Map<string, string | undefined> {
  const inFile = new GithubSlugger();
  const onPage = new GithubSlugger();
  const headings = [...walk(parse(markdown))]
    .filter(({ type }) => type === 'heading')
    .map((node) => ({ at: startOf(node), text: textOf(node), id: inFile.slug(textOf(node)) }));
  const ids = new Map<string, string | undefined>(headings.map(({ id }) => [id, undefined]));
  for (const { start, end } of partsOf(markdown, page)) {
    for (const { at, text, id } of headings) {
      if (at >= start && at < end) ids.set(id, onPage.slug(text));
    }
  }
  return ids;
}

/** Whether the path exists as it's written. A Mac also finds it in another case, and GitHub doesn't. */
function isInRepository(repoRoot: string, path: string): boolean {
  if (!existsSync(posix.join(repoRoot, path))) return false;
  if (path === '.') return true;
  const names = path.split('/');
  return names.every((name, i) =>
    readdirSync(posix.join(repoRoot, ...names.slice(0, i))).includes(name),
  );
}

/** `https://github.com/…/blob/main/<file>`, which a README uses because npm shows it too. */
const ON_GITHUB = new RegExp(`^${REPO}/(?:blob|tree)/main/(?=[^#])`);

/** Parts of the repository's own page on GitHub that have a page of the site's own. */
const ON_SITE: Record<string, string> = { [`${REPO}#let-an-agent-build-it`]: '/agents/' };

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
  const own = ON_SITE[href];
  if (own) return own;
  const fromRoot = ON_GITHUB.test(href);
  if (!fromRoot && HAS_SCHEME.test(href)) return href;

  const [path = '', anchor] = href.replace(ON_GITHUB, '').split('#');
  const folder = fromRoot ? '' : posix.dirname(page.source);
  const file = path === '' ? page.source : posix.join(folder, path).replace(/\/$/, '');
  // A path from the root of a domain leads nowhere on GitHub, where people read these files too.
  if (path.startsWith('/') || file.startsWith('..') || !isInRepository(repoRoot, file)) {
    throw new Error(`${page.source}: the link ${href} leads to no file`);
  }

  const onDisk = posix.join(repoRoot, file);
  // The command has a page in the docs of each kit. A link stays in the docs that it's in.
  const made = PAGES.filter(({ source }) => source === file);
  const target = made.find(({ kit }) => kit === page.kit) ?? made[0];
  if (!target) {
    const view = statSync(onDisk).isDirectory() ? 'tree' : isImage ? 'raw' : 'blob';
    const address = `${REPO}/${view}/main${file === '.' ? '' : `/${file}`}`;
    return anchor ? `${address}#${anchor}` : address;
  }

  const address = `/${target.slug}/`;
  if (!anchor) return address;
  const ids = headingIds(target === page ? markdown : readFileSync(onDisk, 'utf8'), target);
  const id = ids.get(anchor);
  if (id === anchor) return target === page ? `#${anchor}` : `${address}#${anchor}`;
  if (id !== undefined) {
    throw new Error(
      `${page.source}: the link ${href} leads to a heading whose id is "${id}" on the site`,
    );
  }
  // The rest of a README isn't on the site, such as its list of the docs. The page made from it is
  // the kit's first, whose sidebar has the same list.
  if (target.sections && ids.has(anchor)) return address;
  throw new Error(`${page.source}: the link ${href} leads to no heading`);
}

/** The text of `page`, from `markdown`, the text of its file. */
export function renderPage(markdown: string, page: PageEntry, repoRoot: string): string {
  return replaceAddresses(bodyOf(markdown, page), page.source, (href, isImage) =>
    resolveLink(href, page, markdown, repoRoot, isImage),
  );
}
