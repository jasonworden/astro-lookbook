import { describe, expect, it } from 'vitest';
import { panelRules } from './panel-rules.js';

const flat = (css: string) => css.replace(/\s+/g, ' ').trim();
const IN_DARK = ':not(:where(.sg-panel[data-theme="dark"] *))';
const IN_LIGHT = ':not(:where(.sg-panel[data-theme="light"] *))';

describe('panelRules', () => {
  it.each([
    // The panel has the attribute too, so this one matches in it already.
    [`[data-theme='light'] .card`, `[data-theme='light'] .card${IN_DARK}`],
    [
      `:root[data-theme='dark'] .card`,
      `:root[data-theme='dark'] .card${IN_LIGHT}, .sg-panel[data-theme='dark'] .card`,
    ],
    [
      `[data-theme='dark']:root .card`,
      `[data-theme='dark']:root .card${IN_LIGHT}, [data-theme='dark'].sg-panel .card`,
    ],
    [
      `:root:not([data-theme='dark']) .card`,
      `:root:not([data-theme='dark']) .card${IN_DARK}, .sg-panel:not([data-theme='dark']) .card`,
    ],
    // As heavy as `html` is.
    [
      `html[data-theme=dark] .card`,
      `html[data-theme=dark] .card${IN_LIGHT}, div:where(.sg-panel)[data-theme=dark] .card`,
    ],
    // On what the rule is for, and before what it draws there.
    [
      `[data-theme='light'] .a > .b:hover::before`,
      `[data-theme='light'] .a > .b:hover${IN_DARK}::before`,
    ],
    // Tailwind's `dark:` on a Starlight site.
    [
      `.dark:where([data-theme=dark], [data-theme=dark] *)`,
      `.dark:where([data-theme=dark], [data-theme=dark] *)${IN_LIGHT}`,
    ],
    [`[data-theme='light'] a, b`, `[data-theme='light'] a${IN_DARK}, b`],
  ])('%s', (selector, expected) => {
    expect(flat(panelRules(`${selector} { color: red; }`)!)).toBe(`${expected} { color: red; }`);
  });

  it('follows a nested rule', () => {
    expect(flat(panelRules(`.a { color: red; [data-theme='light'] & { color: blue; } }`)!)).toBe(
      `.a { color: red; [data-theme='light'] &${IN_DARK} { color: blue; } }`,
    );
  });

  it.each([
    // The page itself: panelTokens has those.
    `:root[data-theme='light'] { --a: 1; }`,
    // Something of a site's own that has a theme.
    `.expressive-code[data-theme='dark'] .line { color: red; }`,
    `theme-select[data-theme='dark'] b { color: red; }`,
    `[data-theme='sepia'] .card { color: red; }`,
    `.card { color: red; }`,
    `.card:where([data-theme='light'], [data-theme='dark'] *) { color: red; }`,
    `/* [data-theme='light'] .card */`,
  ])('has nothing to do for %s', (css) => {
    expect(panelRules(css)).toBeUndefined();
  });
});
