// The text of the components in src/content/docs/*.mdx, for the Markdown versions of those pages.
import {
  AGENT_PROMPT,
  FIX_GAPS_PROMPT,
  INIT_COMMAND,
  NEEDS,
  SKILL_STEPS,
  STYLE_GUIDE_COMMAND,
} from './commands';
import { ABOUT_KIND, DEMO_SITES, demoLinks, KIT_DEMOS, REAL_SITES } from './showcase';

/** A command in a block of its own, or two in a row would read as one. */
const block = (command: string, language: string) => `\`\`\`${language}\n${command}\n\`\`\``;

const COMPONENTS: Record<string, () => string> = {
  AgentBlock: () =>
    SKILL_STEPS.flatMap(({ label, commands }) => [
      `${label}:`,
      ...commands.map((command) => block(command, 'text')),
    ]).join('\n\n'),
  AgentPrompt: () =>
    [AGENT_PROMPT, FIX_GAPS_PROMPT].map((line) => block(line, 'text')).join('\n\n'),
  StyleGuideCommand: () => block(STYLE_GUIDE_COMMAND, 'text'),
  InitCommand: () => `${block(INIT_COMMAND, 'bash')}\n\n${NEEDS}`,
  SiteCards: () =>
    REAL_SITES.map(({ name, href, label }) => `- [${name}](${href}): ${label}`).join('\n'),
  DemoCards: () =>
    DEMO_SITES.map((demo) => {
      const { open, guide, code } = demoLinks(demo);
      return `### ${demo.label}\n\n${demo.line}\n\n- [Open](${open})\n- [Style guide](${guide})\n- [Code](${code})`;
    }).join('\n\n'),
  DemoLinks: () =>
    KIT_DEMOS.map(
      (demo) => `- [${demo.label}](${demoLinks(demo).guide}): ${ABOUT_KIND[demo.kind]}`,
    ).join('\n'),
  // A picture says nothing that the text doesn't.
  DemoPicture: () => '',
};
/** The ones that go around Markdown. Only their tags go. */
const WRAPPERS = ['Band', 'Opening', 'Fragment'];

const CODE_BLOCK = /^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[ \t]*$/gm;
const COMMENT = /\{\/\*[\s\S]*?\*\/\}/g;
const IMPORT = /^import .*;$/gm;
/** Around words in a paragraph, only for how they look. */
const SPAN = /<\/?span\b[^>]*>/g;
const TAG = /^[ \t]*<(\/?)([A-Z]\w*)[^>]*>[ \t]*$/gm;

const FILE = 'src/lib/component-markdown.ts';

function plain(mdx: string, source: string): string {
  return mdx
    .replace(COMMENT, '')
    .replace(IMPORT, '')
    .replace(SPAN, '')
    .replace(TAG, (_tag, closing: string, name: string) => {
      if (WRAPPERS.includes(name)) return '';
      const text = COMPONENTS[name];
      if (!text || closing) throw new Error(`${source}: <${name}> has no text in ${FILE}`);
      return text();
    });
}

/** The Markdown in an MDX page, with text in place of its components. Blocks of code stay as they are. */
export function mdxToMarkdown(mdx: string, source: string): string {
  let out = '';
  let end = 0;
  for (const { 0: code, index } of mdx.matchAll(CODE_BLOCK)) {
    out += plain(mdx.slice(end, index), source) + code;
    end = index + code.length;
  }
  return (out + plain(mdx.slice(end), source)).replace(/\n{3,}/g, '\n\n');
}
