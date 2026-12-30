import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = join(import.meta.dirname, '../../dist');
if (!existsSync(dist)) throw new Error('There is no built site. Run `pnpm site:build` first.');

export const isBuilt = (file: string) => existsSync(join(dist, file));

export const readBuilt = (file: string) => readFileSync(join(dist, file), 'utf8');

export const bytesOf = (file: string) => readFileSync(join(dist, file));

/** Everything in the built site, such as `docs/astro/index.html`. */
export const distFiles = readdirSync(dist, { recursive: true, encoding: 'utf8' }).sort();

export const htmlFiles = distFiles.filter((file) => file.endsWith('.html'));

/** The file that answers for an address on the site. */
export const fileOf = (pathname: string) =>
  decodeURI(pathname).slice(1) + (pathname.endsWith('/') ? 'index.html' : '');

const parsed = new Map<string, Document>();

export function parseBuilt(file: string): Document {
  const known = parsed.get(file);
  if (known) return known;
  const document = new DOMParser().parseFromString(readBuilt(file), 'text/html');
  parsed.set(file, document);
  return document;
}
