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

const THEMES = ['light', 'dark'];

const HAS_THEME = String.raw`\[data-theme=(?:"[^"]*"|'[^']*'|[^\]"']*)\]`;
/** `:root`, what it says of the page's theme, and what's in it. */
const ROOT = new RegExp(
  String.raw`^:root((?:${HAS_THEME}|:not\(${HAS_THEME}\))*)(?:\s+(.+))?$`,
  's',
);

/**
 * Reads a selector that starts at the root: the themes of a page where it can match, and the selector
 * for something in the page, if it isn't for the root itself.
 *
 * @param {string} selector
 */
function readRoot(selector) {
  const found = ROOT.exec(selector);
  if (!found) return undefined;
  const conditions = [...found[1].matchAll(/(:not\()?\[data-theme=["']?([^\]"']*)/g)];
  const themes = THEMES.filter((theme) =>
    conditions.every(([, not, name]) => (name === theme) !== Boolean(not)),
  );
  return { themes, inner: found[2] };
}

/** @param {string} selector */
function panelSelector(selector) {
  const root = readRoot(selector);
  if (!root || root.inner || root.themes.length === 0) return undefined;
  return root.themes.length === THEMES.length ? PANEL : `${PANEL}[data-theme="${root.themes[0]}"]`;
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

/**
 * What Expressive Code, which draws Starlight's code blocks, writes for its themes, for the panels. Its
 * variables go on each panel, as above. Rules for the blocks on a page of one theme, such as
 * `:root[data-theme='light'] .expressive-code`, go for the blocks in the panels of that theme.
 *
 * @param {string} stylesheet
 * @returns {string}
 */
export function panelCode(stylesheet) {
  const variables = panelTokensOf(stylesheet);
  const blocks = postcss.parse(stylesheet);
  blocks.walkRules((rule) => {
    const isForTheme = rule.selectors.some((selector) => readRoot(selector));
    rule.replaceWith(isForTheme ? THEMES.flatMap((theme) => blockRules(rule, theme)) : []);
  });
  prune(blocks);
  return [variables, blocks]
    .map((root) => root.toString().trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * A rule for the blocks on a page, for those in the panels of one theme.
 *
 * @param {import('postcss').Rule} rule
 * @param {string} theme
 */
function blockRules(rule, theme) {
  // Heavier than the rules it's made from, because those match in a panel too, by the page's theme.
  const panel = `${PANEL}.sg-theme[data-sg-panel][data-theme="${theme}"]`;
  /** @type {string[]} */
  const applies = [];
  /** @type {string[]} */
  const others = [];
  for (const selector of rule.selectors) {
    const { themes, inner } = readRoot(selector) ?? { themes: THEMES, inner: selector };
    if (inner) (themes.includes(theme) ? applies : others).push(`${panel} ${inner}`);
  }
  const rules = [];
  // What a page of the other theme sets on the block itself. It takes the panel's instead.
  if (others.length > 0) {
    const reset = postcss.rule({ selectors: others });
    rule.each((node) => {
      if (node.type === 'decl' && node.prop.startsWith('--')) {
        reset.append({ prop: node.prop, value: 'inherit' });
      }
    });
    if (reset.nodes.length > 0) rules.push(reset);
  }
  if (applies.length > 0) rules.push(rule.clone({ selectors: applies }));
  return rules;
}

/**
 * Takes out at-rules that hold nothing, or nothing any more.
 *
 * @param {import('postcss').Container} container
 */
function prune(container) {
  container.each((node) => {
    if (node.type !== 'atrule') return;
    prune(node);
    if (!node.nodes?.length) node.remove();
  });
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
  // What is left of one that held none of them, @keyframes included.
  prune(root);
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
        // Every panel has a code block's: see panelCode.
        if (!shared.has(prop) && !prop.startsWith('--ec-')) {
          reset.append({ prop, value: 'initial' });
        }
      });
      if (reset.nodes.length > 0) rule.before(reset);
    });
}
