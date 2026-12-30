import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parsingOnce } from '../lib/markdown';
import { REPO, SITE_NAME } from '../site';
import { PAGES, type PageEntry } from './manifest';
import { renderPage } from './transform';

export interface SyncOptions {
  /** The repository's root, as a path. */
  repoRoot: string;
  /** Starlight's content folder. The sync owns the `docs` folder in it, and touches nothing else. */
  outDir: string;
}

/** Tags that replace the ones Starlight makes from the page's title. */
const headFor = (browserTitle: string) => [
  { tag: 'title', content: `${browserTitle} | ${SITE_NAME}` },
  { tag: 'meta', attrs: { property: 'og:title', content: browserTitle } },
];

// JSON is YAML too, whatever is in it.
const frontmatter = ({ source, title, browserTitle, description }: PageEntry) => `---
# Made from ${source}. Change that file, not this one.
title: ${JSON.stringify(title)}
description: ${JSON.stringify(description)}
editUrl: ${JSON.stringify(`${REPO}/edit/main/${source}`)}
head: ${JSON.stringify(browserTitle ? headFor(browserTitle) : [])}
---

`;

/** Writes the docs pages, and deletes those that are no longer in `PAGES`. */
export function syncContent({ repoRoot, outDir }: SyncOptions): void {
  const pages = parsingOnce(
    () =>
      new Map(
        PAGES.map((page) => {
          const markdown = readFileSync(join(repoRoot, page.source), 'utf8');
          const text = frontmatter(page) + renderPage(markdown, page, repoRoot);
          return [join(outDir, `${page.slug}.md`), text];
        }),
      ),
  );

  const own = join(outDir, 'docs');
  mkdirSync(own, { recursive: true });
  for (const entry of readdirSync(own, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name);
    if (entry.isFile() && !pages.has(path)) rmSync(path);
  }

  for (const [path, text] of pages) {
    // The dev server reloads for a file that's written, even with the same text.
    if (existsSync(path) && readFileSync(path, 'utf8') === text) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
}
