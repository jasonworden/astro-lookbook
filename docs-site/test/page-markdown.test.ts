// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { INIT_COMMAND, INSTALL_COMMANDS, STYLE_GUIDE_COMMAND } from '../src/lib/commands';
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

  it('is not /agents.md, which on many disks is the same file as /AGENTS.md', () => {
    expect(markdownPath('agents')).toBe('/agents/index.md');
    expect(markdownPath('theme-authors')).toBe('/theme-authors.md');
    expect(markdownPath('examples')).toBe('/examples.md');
  });

  it.each(['index', '404'])('is nothing for %s', (id) => {
    expect(markdownPath(id)).toBeUndefined();
  });
});

describe('pageMarkdown', () => {
  it('opens with the title and the description', () => {
    expect(markdown('\nText.\n')).toBe('# Themes\n\n> Light and dark.\n\nText.\n');
  });

  it('makes links to this site absolute, and leaves the others', () => {
    const text = markdown(
      '[a](/docs/astro/#install) [b](#here) [c](https://example.com/)\n\n[d]: /docs/astro/init/\n',
    );
    expect(text).toContain(`[a](${SITE}/docs/astro/#install)`);
    expect(text).toContain(`[b](${SITE}/docs/astro/themes/#here)`);
    expect(text).toContain('[c](https://example.com/)');
    expect(text).toContain(`[d]: ${SITE}/docs/astro/init/`);
  });

  it('finds a link in HTML, in angle brackets and between two stray backticks', () => {
    const text = markdown(
      [
        '<a href="/docs/astro/init/">a</a>',
        '[b](</docs/astro/init/#options>)',
        'A stray ` here.',
        '[c](/docs/astro/)',
        'Another ` here.',
      ].join('\n\n'),
    );
    expect(text).toContain(`<a href="${SITE}/docs/astro/init/">`);
    expect(text).toContain(`[b](<${SITE}/docs/astro/init/#options>)`);
    expect(text).toContain(`[c](${SITE}/docs/astro/)`);
  });

  it('leaves code alone', () => {
    const code = '```md\n[a](/a/)\n```\n\n`[b](/b/)` and ``[c](/c/)``';
    expect(markdown(code)).toContain(code);
  });
});

describe('pageMarkdown of a page with components', () => {
  const fromMdx = (body: string) =>
    pageMarkdown({ id: 'agents', filePath: 'agents.mdx', body, data: { title: 'Agents' } });

  it('leaves out the imports, the comments and the tags around the text', () => {
    const text = fromMdx(
      [
        "import Band from '../../components/Band.astro';",
        "import Opening from '../../components/Opening.astro';",
        '<Opening title={frontmatter.title}>\n\nText.\n\n<Fragment slot="side">',
        '{/* Not for readers. */}',
        'Beside it.\n\n</Fragment>\n\n</Opening>',
        '<Band\n  color="ink"\n  isSplit\n>\n\n## A heading\n\n- One\n\n</Band>',
      ].join('\n\n'),
    );
    expect(text).toBe('# Agents\n\nText.\n\nBeside it.\n\n## A heading\n\n- One\n');
  });

  it('has each command in a block of its own', () => {
    const [first, second] = INSTALL_COMMANDS;
    expect(fromMdx('<AgentBlock />')).toContain(
      `\`\`\`text\n${first}\n\`\`\`\n\n\`\`\`text\n${second}\n\`\`\``,
    );
    expect(fromMdx('<StyleGuideCommand />')).toContain(
      `\`\`\`text\n${STYLE_GUIDE_COMMAND}\n\`\`\``,
    );
    expect(fromMdx('<InitCommand />')).toContain(`\`\`\`bash\n${INIT_COMMAND}\n\`\`\``);
  });

  it('leaves code that looks like a tag', () => {
    const code =
      '```astro\nimport a from "a";\n<StyleGuide title="Style guide" theme="dark" />\n```';
    expect(fromMdx(code)).toContain(code);
  });

  it('stops at a component that it has no text for', () => {
    expect(() => fromMdx('Text.\n\n<Chart />')).toThrow('Chart');
  });
});
