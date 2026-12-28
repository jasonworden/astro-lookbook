// @vitest-environment node
// The exact CSS that comes out. What it means in a browser is in e2e/panels.spec.ts, because happy-dom
// gets `:where()`, `:not()` and `:is()` wrong when they hold more than one element's selector.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { forPanels } from './panels.js';

/** One line, with the spaces and semicolons that PostCSS may leave out. */
const flat = (css: string | undefined) =>
  css
    ?.replace(/;?\s*\}\s*/g, '; } ')
    .replace(/\} ; \}/g, '} }')
    .replace(/\s+/g, ' ')
    .trim();

const OUTSIDE = ':where(:not([data-sg-panel], [data-sg-panel] *))';
const IN_DARK = ":where([data-sg-panel='dark'], [data-sg-panel='dark'] *)";
const IN_LIGHT = ":where([data-sg-panel='light'], [data-sg-panel='light'] *)";

describe('custom properties on the root', () => {
  it('repeats them on every panel, right after their rule, and nothing else', () => {
    expect(
      flat(forPanels(':root { --a: 1; color: red; --b: var(--a) !important; } .dark { --a: 2; }')),
    ).toBe(
      ':root { --a: 1; color: red; --b: var(--a) !important; } ' +
        ':root :where([data-sg-panel]) { --a: 1; --b: var(--a) !important; } .dark { --a: 2; }',
    );
    expect(flat(forPanels('html { --a: 1; }'))).toBe(
      'html { --a: 1; } html :where([data-sg-panel]) { --a: 1; }',
    );
  });

  it('keeps them in the same layer and media query', () => {
    expect(
      flat(forPanels('@layer base { @media print { :root { --a: 1; } } :root { --a: 2; } }')),
    ).toBe(
      '@layer base { @media print { :root { --a: 1; } :root :where([data-sg-panel]) { --a: 1; } } ' +
        ':root { --a: 2; } :root :where([data-sg-panel]) { --a: 2; } }',
    );
  });

  it('takes only the root from a list of selectors', () => {
    expect(flat(forPanels(":root, [data-theme='light'], ::backdrop { --a: 1; }"))).toBe(
      ":root, [data-theme='light'], ::backdrop { --a: 1; } :root :where([data-sg-panel]) { --a: 1; }",
    );
  });

  it("gives a theme's own to that theme's panels", () => {
    expect(flat(forPanels('html.dark { --a: 1; }'))).toBe(
      "html.dark { --a: 1; } html:is(.dark, :root) :where([data-sg-panel='dark']), " +
        "html.dark:where(:not(:root)) :where([data-sg-panel='light']) { --a: 1; }",
    );
  });
});

describe('a rule for something inside a page of one theme', () => {
  it('has a selector for the page, for dark panels and for light ones', () => {
    expect(flat(forPanels('.dark .x { order: 1; }'))).toBe(
      `.dark .x${OUTSIDE}, :is(.dark, :root) .x${IN_DARK}, .dark:where(:not(:root)) .x${IN_LIGHT} { order: 1; }`,
    );
    expect(flat(forPanels('html:not(.dark) .x { order: 1; }'))).toBe(
      `html:not(.dark) .x${OUTSIDE}, html:not(:is(.dark, :root)) .x${IN_DARK}, ` +
        `html:not(.dark:where(:not(:root))) .x${IN_LIGHT} { order: 1; }`,
    );
  });

  it('leaves the other selectors in a list as they are', () => {
    expect(flat(forPanels('.a, .dark .x, .b:hover { order: 1; }'))).toBe(
      `.a, .dark .x${OUTSIDE}, :is(.dark, :root) .x${IN_DARK}, .dark:where(:not(:root)) .x${IN_LIGHT}, .b:hover { order: 1; }`,
    );
  });

  it.each([
    ['.x::before', '.x', '::before'],
    ['.x:after', '.x', ':after'],
    ['.x::-webkit-scrollbar-thumb:hover', '.x', '::-webkit-scrollbar-thumb:hover'],
    ['::selection', '', '::selection'],
    [String.raw`[title='a::b']`, "[title='a::b']", ''],
    [String.raw`.md\:x`, String.raw`.md\:x`, ''],
  ])('puts the panel before any pseudo-element: %s', (subject, element, rest) => {
    expect(forPanels(`.dark ${subject} {}`)).toContain(`.dark ${element}${OUTSIDE}${rest}, `);
  });
});

describe('nesting', () => {
  it('is written out where a panel needs it, in the same order', () => {
    const css = `
      .x {
        order: 1;
        .dark & { order: 2; }
        order: 3;
        @media print { html.dark &:hover { order: 4; } }
      }`;
    expect(flat(forPanels(css))).toBe(
      flat(`
        .x { order: 1; }
        .dark :is(.x)${OUTSIDE}, :is(.dark, :root) :is(.x)${IN_DARK}, .dark:where(:not(:root)) :is(.x)${IN_LIGHT} { order: 2; }
        .x { order: 3; }
        @media print {
          html.dark :is(.x):hover${OUTSIDE}, html:is(.dark, :root) :is(.x):hover${IN_DARK}, html.dark:where(:not(:root)) :is(.x):hover${IN_LIGHT} { order: 4; }
        }`),
    );
  });

  it('stays where no panel needs it', () => {
    expect(forPanels('.x { &:hover { order: 1; } .y { order: 2; } }')).toBeUndefined();
  });

  it.each(['@scope (.y) { .dark & { order: 1; } }', '.dark &-y { order: 1; }'])(
    "stays where it can't be written out: %s",
    (nested) => expect(forPanels(`.x { ${nested} }`)).toBeUndefined(),
  );
});

describe('CSS with nothing to do', () => {
  it.each([
    '',
    '/* .dark .x {} */',
    ':root { color: red; }',
    'html.dark { color-scheme: dark; }',
    // A panel has the class itself.
    '.dark { --a: 1; }',
    '.dark.x { order: 1; }',
    '.dark::view-transition-new(root) { order: 1; }',
    '.dark + .x { order: 1; }',
    '.darker .x { order: 1; }',
    '.dark-mode .x { order: 1; }',
    String.raw`.dark\:x .y { order: 1; }`,
    "[title='.dark .x'] { order: 1; }",
    "[data-theme='dim'] .x { order: 1; }",
    '@keyframes dark { from { --a: 1; } }',
    '.x:has(.dark .y) { order: 1; }',
  ])('is left alone: %s', (css) => expect(forPanels(css)).toBeUndefined());

  it("is what the kit's own stylesheet is", () => {
    const kit = readFileSync(new URL('../core/kit.css', import.meta.url), 'utf-8');
    expect(forPanels(kit)).toBeUndefined();
  });
});
