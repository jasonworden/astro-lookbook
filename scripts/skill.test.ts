// @vitest-environment node
// The skill names the kit's components, tokens and guides. An agent follows it as written, so a name
// that's gone from the kit would send it the wrong way.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string) => readFileSync(join(root, path), 'utf-8');

const files = readdirSync(join(root, 'skills'), { recursive: true, encoding: 'utf-8' })
  .filter((path) => path.endsWith('.md'))
  .map((path) => join('skills', path));
const skills = files.filter((path) => basename(path) === 'SKILL.md');

const REPOSITORY = 'https://github.com/jasonworden/lookbooklet/blob/main/';

it('finds the skills', () => {
  expect(skills.sort()).toEqual(
    ['fix-gaps', 'style-guide'].map((name) => join('skills', name, 'SKILL.md')),
  );
});

describe.each(skills)('%s', (path) => {
  const frontmatter = /^---\n(.*?)\n---\n/s.exec(read(path))?.[1] ?? '';
  const field = (name: string) => new RegExp(`^${name}: (.+)$`, 'm').exec(frontmatter)?.[1] ?? '';

  it('is named after its folder', () => {
    expect(field('name')).toBe(basename(dirname(path)));
  });

  // The limit is from https://agentskills.io/specification.
  it('has a description that an agent can load', () => {
    expect(field('description')).toMatch(/^Use when /);
    expect(field('description').length).toBeLessThanOrEqual(1024);
    // YAML would read either of these as something other than text.
    expect(field('description')).not.toMatch(/: | #/);
  });
});

describe.each(files)('%s', (path) => {
  const text = read(path);

  it('links only to files that exist', () => {
    for (const [, href = ''] of text.matchAll(/\]\(([^)#\s]+)[^)]*\)/g)) {
      if (href.startsWith(REPOSITORY)) {
        expect(existsSync(join(root, href.slice(REPOSITORY.length))), href).toBe(true);
      } else if (!href.startsWith('https://')) {
        expect(existsSync(join(root, dirname(path), href)), href).toBe(true);
      }
    }
  });

  it('uses only tokens and classes that the kit has', () => {
    const css = read('core/kit.css');
    const names = new Set(text.match(/(?:--|\.)sg-[a-z]+(?:-[a-z]+)*/g));
    for (const name of names) expect(css, name).toContain(name);
  });
});

it('names guides that both kits have', () => {
  const text = files.map(read).join('\n');
  for (const [, guide = ''] of text.matchAll(/`docs\/([a-z]+\.md)`/g)) {
    // Only an Astro site can be a Starlight one.
    const kits = guide === 'starlight.md' ? ['astro'] : ['astro', 'vitepress'];
    for (const kit of kits) {
      const path = join('packages', kit, 'docs', guide);
      expect(existsSync(join(root, path)), relative('.', path)).toBe(true);
    }
  }
});
