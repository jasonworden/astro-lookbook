import type { ExpressiveCodeTheme } from '@astrojs/starlight/expressive-code';

type ThemeInput = ConstructorParameters<typeof ExpressiveCodeTheme>[0];

/**
 * The colors of the code blocks, which are the brand's on the ink of the logo. They're the same in both
 * themes. test/colors.test.ts holds each one to 4.5:1.
 */
export const CODE = {
  background: '#1c1a17',
  text: '#f5f1e8',
  /** Tags, keywords and commands. */
  keyword: '#ffd02e',
  /** Strings, numbers and constants. */
  string: '#c9b0f7',
  /** The names of properties and functions. */
  name: '#ffe88f',
  comment: '#b3aa9a',
  inserted: '#9be3b4',
  deleted: '#ffa8a8',
};

// A longer scope wins over a shorter one. Between equals, the later rule does.
const rule = (foreground: string, ...scope: string[]) => ({ scope, settings: { foreground } });

/** For Starlight's `expressiveCode.themes`, in the format of a VS Code theme. */
export const CODE_THEME: ThemeInput = {
  name: 'lookbooklet',
  type: 'dark',
  colors: { 'editor.background': CODE.background, 'editor.foreground': CODE.text },
  tokenColors: [
    rule(CODE.comment, 'comment', 'punctuation.definition.comment'),
    rule(CODE.string, 'string', 'constant', 'support.constant', 'variable.language'),
    rule(CODE.text, 'punctuation', 'meta.brace', 'keyword.operator', 'string.unquoted'),
    rule(CODE.string, 'punctuation.definition.string', 'keyword.other.unit'),
    rule(CODE.keyword, 'keyword.control', 'storage', 'entity.name.tag', 'support.class.component'),
    rule(CODE.keyword, 'entity.name.function.shell', 'entity.name.command', 'markup.heading'),
    rule(CODE.name, 'support.type.property-name', 'entity.name.function', 'support.function'),
    rule(CODE.name, 'entity.other.attribute-name.class', 'entity.name.type', 'variable.css'),
    rule(CODE.inserted, 'markup.inserted', 'punctuation.definition.inserted'),
    rule(CODE.deleted, 'markup.deleted', 'punctuation.definition.deleted'),
  ],
};
