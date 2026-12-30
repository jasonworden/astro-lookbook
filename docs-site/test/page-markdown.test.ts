// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { markdownPath, pageMarkdown } from '../src/lib/page-markdown';
import { SITE } from '../src/site';

const markdown = (body: string) =>
  pageMarkdown({
    id: 'docs/astro/themes',
    body,
    data: { title: 'Themes', description: 'Light and dark.' },
  });

describe('markdownPath', () => {
  it('is the address of a docs page, with .md for its last slash', () => {
    expect(markdownPath('docs/astro')).toBe('/docs/astro.md');
    expect(markdownPath('docs/astro/themes')).toBe('/docs/astro/themes.md');
  });

  it.each(['index', '404', 'agents'])('is nothing for %s', (id) => {
    expect(markdownPath(id)).toBeUndefined();
  });
});

describe('pageMarkdown', () => {
  it('opens with the title and the description', () => {
    expect(markdown('\nText.\n')).toBe('# Themes\n\n> Light and dark.\n\nText.\n');
  });

  it('makes links to this site absolute, and leaves the others', () => {
    const text = markdown(
      '[a](/docs/astro/#install) [b](#here) [c](https://example.com/)\n\n[d]: /docs/init/\n',
    );
    expect(text).toContain(`[a](${SITE}/docs/astro/#install)`);
    expect(text).toContain(`[b](${SITE}/docs/astro/themes/#here)`);
    expect(text).toContain('[c](https://example.com/)');
    expect(text).toContain(`[d]: ${SITE}/docs/init/`);
  });

  it('finds a link in HTML, in angle brackets and between two stray backticks', () => {
    const text = markdown(
      [
        '<a href="/docs/init/">a</a>',
        '[b](</docs/init/#options>)',
        'A stray ` here.',
        '[c](/docs/astro/)',
        'Another ` here.',
      ].join('\n\n'),
    );
    expect(text).toContain(`<a href="${SITE}/docs/init/">`);
    expect(text).toContain(`[b](<${SITE}/docs/init/#options>)`);
    expect(text).toContain(`[c](${SITE}/docs/astro/)`);
  });

  it('leaves code alone', () => {
    const code = '```md\n[a](/a/)\n```\n\n`[b](/b/)` and ``[c](/c/)``';
    expect(markdown(code)).toContain(code);
  });
});
