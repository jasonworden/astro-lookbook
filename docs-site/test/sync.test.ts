// @vitest-environment node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { PAGES } from '../src/content-sync/manifest';
import { syncContent } from '../src/content-sync/sync';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
let outDir: string;

beforeEach(() => {
  outDir = mkdtempSync(join(tmpdir(), 'lookbooklet-site-'));
});
afterEach(() => rmSync(outDir, { recursive: true, force: true }));

const write = (path: string, text: string) => {
  mkdirSync(dirname(join(outDir, path)), { recursive: true });
  writeFileSync(join(outDir, path), text);
};
const read = (path: string) => readFileSync(join(outDir, path), 'utf8');

it('writes each page, with its title, its description and where to edit it', () => {
  syncContent({ repoRoot, outDir });
  for (const { slug } of PAGES) expect(existsSync(join(outDir, `${slug}.md`)), slug).toBe(true);
  expect(read('docs/astro/styling.md')).toMatch(
    /^---\n# Made from packages\/astro\/docs\/styling\.md\..*\ntitle: "Colors, fonts and CSS"\ndescription: ".+"\neditUrl: "https:\/\/github\.com\/jasonworden\/lookbooklet\/edit\/main\/packages\/astro\/docs\/styling\.md"\nhead: \[.+\]\n---\n\n/,
  );
});

it('deletes a page that it no longer makes, and nothing outside docs/', () => {
  write('docs/astro/gone.md', 'old');
  write('index.mdx', 'home');
  syncContent({ repoRoot, outDir });
  expect(existsSync(join(outDir, 'docs/astro/gone.md'))).toBe(false);
  expect(read('index.mdx')).toBe('home');
});

it('leaves a page alone when its text is the same', () => {
  syncContent({ repoRoot, outDir });
  const path = join(outDir, 'docs/astro/init.md');
  utimesSync(path, 1, 1);
  syncContent({ repoRoot, outDir });
  expect(statSync(path).mtimeMs).toBe(1000);
});
