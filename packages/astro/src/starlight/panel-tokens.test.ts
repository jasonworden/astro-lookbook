import { describe, expect, it } from 'vitest';
import { componentStyles, layerOrder, panelCode, panelTokens } from './panel-tokens.js';

const flat = (css: string) => css.replace(/\s+/g, ' ').trim();

describe('panelTokens', () => {
  it('sets the :root tokens on every panel, and a theme on its own', () => {
    expect(
      flat(
        panelTokens(`
          :root { --a: 1; --b: var(--a); }
          :root[data-theme="light"] { --a: 2; }
          :root[data-theme='dark'] { --a: 3; }
        `),
      ),
    ).toBe(
      '.sg-panel { --a: 1; --b: var(--a); } .sg-panel[data-theme="light"] { --a: 2; } .sg-panel[data-theme="dark"] { --a: 3; }',
    );
  });

  it('keeps layers and media queries, which decide what wins', () => {
    expect(
      flat(
        panelTokens(
          '@layer base { :root, ::backdrop { --a: 1; } @media (min-width: 50em) { :root { --a: 2; } } }',
          ':root { --a: 3; }',
        ),
      ),
    ).toBe(
      '@layer base { .sg-panel { --a: 1; } @media (min-width: 50em) { .sg-panel { --a: 2; } } } .sg-panel { --a: 3; }',
    );
  });

  it('unsets a token that only one theme has, so none is inherited', () => {
    expect(
      flat(
        panelTokens(`
          :root { --a: 1; }
          :root[data-theme='light'] { --a: 2; --b: 3; }
        `),
      ),
    ).toBe(
      '.sg-panel { --a: 1; } .sg-panel { --b: initial; } .sg-panel[data-theme="light"] { --a: 2; --b: 3; }',
    );
  });

  it('counts a token as shared when another stylesheet has the rest', () => {
    expect(
      flat(
        panelTokens('@layer base { :root { --a: 1; } }', ':root[data-theme="light"] { --a: 2; }'),
      ),
    ).toBe('@layer base { .sg-panel { --a: 1; } } .sg-panel[data-theme="light"] { --a: 2; }');
  });

  it("takes 'not dark' for light", () => {
    expect(flat(panelTokens(`:root { --a: 1; } :root:not([data-theme='dark']) { --a: 2; }`))).toBe(
      '.sg-panel { --a: 1; } .sg-panel[data-theme="light"] { --a: 2; }',
    );
  });

  it('reads the theme before `:root` too, and keeps the weight of `:root:root`', () => {
    expect(flat(panelTokens(`:root:root { --a: 1; } [data-theme='light']:root { --a: 2; }`))).toBe(
      '.sg-panel.sg-panel { --a: 1; } .sg-panel[data-theme="light"] { --a: 2; }',
    );
  });

  it('finds a theme that is nested in `:root`', () => {
    const css = `@layer utilities {
      :root { --a: 1; &[data-theme='light'] { --a: 2; } &[data-theme='dark'] { --a: 3; } }
    }`;
    expect(flat(panelTokens(css))).toBe(
      '@layer utilities { .sg-panel { --a: 1 } .sg-panel[data-theme="light"] { --a: 2; } .sg-panel[data-theme="dark"] { --a: 3; } }',
    );
  });

  it("doesn't unset a code block's variables, which every panel has", () => {
    expect(flat(panelTokens(`:root[data-theme='light'] { --ec-codeBg: white; }`))).toBe(
      '.sg-panel[data-theme="light"] { --ec-codeBg: white; }',
    );
  });

  it('leaves out everything else', () => {
    expect(
      panelTokens(`
        /* A comment. */
        @layer a, b;
        @keyframes spin { to { rotate: 1turn; } }
        @media print { a { color: red; } }
        :root { color-scheme: dark; }
        :root[data-has-sidebar] { --a: 1; }
        :root[data-theme="light"] .card { --a: 1; }
        a { --a: 1; }
      `),
    ).toBe('');
  });
});

describe('panelCode', () => {
  // As Expressive Code writes it for Starlight's two themes, with fewer declarations.
  const CODE = `
    @layer starlight.components {
      :root, :root:not([data-theme='dark']) .expressive-code[data-theme='dark'] { --ec-a: 1; --ec-b: 1; }
      .expressive-code .ec-line, :root:not([data-theme='dark']) .expressive-code[data-theme='dark'] .ec-line { color: var(--0); }
      @media (prefers-color-scheme: light) {
        :root:not([data-theme='dark']) { --ec-a: 2; }
        :root:not([data-theme='dark']) .expressive-code .ec-line { color: var(--1); }
      }
      :root[data-theme='light'] .expressive-code:not([data-theme='dark']), .expressive-code[data-theme='light'] { --ec-a: 2; }
      :root[data-theme='light'] .expressive-code:not([data-theme='dark']) .ec-line, .expressive-code[data-theme='light'] .ec-line { color: var(--1); }
    }
  `;

  it.each(['light', 'dark'])('gives a block the theme of its panel, on a %s page', (page) => {
    const other = page === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = page;
    const block = '<div class="expressive-code"><b class="ec-line"></b></div>';
    const panel = (theme: string) =>
      `<div class="sg-panel sg-theme" data-sg-panel="${theme}" data-theme="${theme}">${block}</div>`;
    document.body.innerHTML = block + panel(page) + panel(other);
    const rules = [...flat(panelCode(CODE)).matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const setOn = (element: Element) =>
      rules
        .filter(([, selector]) => element.matches(selector!.trim()))
        .map(([, , declarations]) => declarations!.trim())
        .at(-1);

    for (const theme of ['light', 'dark']) {
      const at = `.sg-panel[data-theme="${theme}"]`;
      const isLight = theme === 'light';
      expect(setOn(document.querySelector(`${at} .ec-line`)!)).toBe(
        isLight ? 'color: var(--1);' : 'color: var(--0);',
      );
      // The page's own rule sets these on the block itself, so a dark one has to undo it.
      expect(setOn(document.querySelector(`${at} .expressive-code`)!)).toBe(
        isLight ? '--ec-a: 2;' : '--ec-a: inherit;',
      );
    }
    // And one outside the panels is left alone.
    expect(setOn(document.querySelector('body > .expressive-code')!)).toBeUndefined();
    delete document.documentElement.dataset.theme;
  });

  it('sets the variables on the panels, in the same layer', () => {
    const css = flat(panelCode(CODE));
    expect(css).toMatch(/^@layer starlight\.components \{ \.sg-panel \{ --ec-a: 1; --ec-b: 1; \}/);
    expect(css).toContain('.sg-panel[data-theme="light"] { --ec-a: 2; }');
  });

  it('has one set of variables for all panels with one theme of code', () => {
    expect(
      flat(panelCode(':root { --ec-a: var(--b); } .expressive-code .ec-line { color: var(--0); }')),
    ).toBe('.sg-panel { --ec-a: var(--b); }');
  });
});

describe('componentStyles', () => {
  it("has a component's tokens for the page, as Starlight writes them in Badge", () => {
    const source = `---
const { text } = Astro.props;
---
<span class="badge">{text}</span>
<style>
  @layer starlight.components {
    :global(:root) { --badge: navy; }
    :global([data-theme='light']:root) { --badge: skyblue; }
    .badge { color: var(--badge); }
  }
</style>`;
    expect(flat(panelTokens(componentStyles(source)))).toBe(
      '@layer starlight.components { .sg-panel { --badge: navy; } .sg-panel[data-theme="light"] { --badge: skyblue; } }',
    );
  });
});

describe('layerOrder', () => {
  it('has each layer where the stylesheets first name it, those inside another too', () => {
    expect(
      layerOrder(
        '@layer base, starlight, nova;',
        '@layer nova { .a { color: red; } @layer cards { .b { color: red; } } }',
        '@media print { @layer starlight.base { .c { color: red; } } } @layer { .d { color: red; } }',
      ),
    ).toBe('@layer base, starlight, nova, nova.cards, starlight.base;\n');
  });

  it('is nothing with no layers', () => {
    expect(layerOrder('.a { color: red; }')).toBe('');
  });
});
