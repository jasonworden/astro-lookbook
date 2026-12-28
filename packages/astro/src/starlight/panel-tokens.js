// Starlight and a site on it set their colors on `:root`, dark first and then light over it, so a page
// has one theme. A style guide shows both at once: this repeats each of those rules for the panel of
// that theme.
//
// JavaScript and not TypeScript, as is index.js: Node loads both from the site's astro.config, and it
// doesn't strip types from a package in node_modules.
import postcss from 'postcss';

/** The kit's sample panels (Story.astro). */
const PANEL = '.sg-panel';
const PANEL_RULE = /^\.sg-panel$/;
const THEME_RULE = /^\.sg-panel\[/;

/** @param {string} selector */
function panelSelector(selector) {
  if (selector === ':root') return PANEL;
  const theme = /^:root\[data-theme=(["']?)(light|dark)\1\]$/.exec(selector);
  return theme ? `${PANEL}[data-theme="${theme[2]}"]` : undefined;
}

/**
 * The custom properties that each stylesheet sets on `:root`, set on the style
 * guide's panels instead. They keep their `@layer` and `@media`, so they win
 * over each other as they do on `:root`.
 *
 * @param {string[]} stylesheets
 * @returns {string}
 */
export function panelTokens(...stylesheets) {
  const roots = stylesheets.map(panelTokensOf);
  resetThemeOnly(roots);
  return roots
    .map((root) => root.toString().trim())
    .filter(Boolean)
    .join('\n');
}

/** @param {string} stylesheet */
function panelTokensOf(stylesheet) {
  const root = postcss.parse(stylesheet);
  root.walkComments((comment) => {
    comment.remove();
  });
  root.walkRules((rule) => {
    const selectors = rule.selectors
      .map(panelSelector)
      .filter((selector) => selector !== undefined);
    rule.walkDecls((decl) => {
      if (!decl.prop.startsWith('--')) decl.remove();
    });
    if (selectors.length === 0 || rule.nodes.length === 0) rule.remove();
    else rule.selectors = selectors;
  });
  // What is left of an at-rule that held none of them, @keyframes included.
  /** @param {import('postcss').AtRule} atRule */
  const prune = (atRule) => {
    atRule.each((node) => {
      if (node.type === 'atrule') prune(node);
    });
    if (!atRule.nodes?.length) atRule.remove();
  };
  root.each((node) => {
    if (node.type === 'atrule') prune(node);
  });
  return root;
}

/**
 * A token that only one theme sets, such as Starlight's `--sl-color-gray-7`,
 * is undefined in the other. A panel would inherit it from a page of that
 * theme, so every panel unsets it first.
 *
 * @param {import('postcss').Root[]} roots
 */
function resetThemeOnly(roots) {
  /** @type {Set<string>} */
  const shared = new Set();
  for (const root of roots)
    root.walkRules(PANEL_RULE, (rule) => {
      rule.walkDecls((decl) => {
        shared.add(decl.prop);
      });
    });
  for (const root of roots)
    root.walkRules(THEME_RULE, (rule) => {
      const reset = postcss.rule({ selector: PANEL });
      rule.walkDecls(({ prop }) => {
        if (!shared.has(prop)) reset.append({ prop, value: 'initial' });
      });
      if (reset.nodes.length > 0) rule.before(reset);
    });
}
