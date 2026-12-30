// A rule for part of a page in one theme, such as `[data-theme='light'] .card`, goes by the theme of the
// page. In a style guide it has to go by the panel's: so it's kept out of the other theme's panel, and
// one that names the root gets a second selector, for the panel of its theme. Outside the panels it's
// as before, and just as heavy. The rules for `:root` itself are in panel-tokens.js.
import postcss from 'postcss';
import parser from 'postcss-selector-parser';

const THEMES = ['light', 'dark'];

/** @param {import('postcss-selector-parser').Node} node */
const isThemeAttribute = (node) => node.type === 'attribute' && node.attribute === 'data-theme';

/** @param {import('postcss-selector-parser').Node} node */
const isRoot = (node) =>
  (node.type === 'pseudo' && node.value === ':root') ||
  (node.type === 'tag' && node.value === 'html');

/**
 * The attributes in `:not([data-theme='dark'])`, or none for anything else.
 *
 * @param {import('postcss-selector-parser').Node} node
 */
function excludedThemes(node) {
  if (node.type !== 'pseudo' || node.value !== ':not') return [];
  const inside = node.nodes.map(({ nodes }) => (nodes.length === 1 ? nodes[0] : undefined));
  return inside.every((it) => it && isThemeAttribute(it)) ? inside : [];
}

/**
 * The theme of the pages where a part of a selector can match, if it's about the page and only one can.
 *
 * @param {import('postcss-selector-parser').Node[]} part
 */
function themeOf(part) {
  const isAboutPage = part.every(
    (node) => isRoot(node) || isThemeAttribute(node) || excludedThemes(node).length > 0,
  );
  if (!isAboutPage) return undefined;
  const themes = THEMES.filter((theme) =>
    part.every((node) =>
      isThemeAttribute(node)
        ? node.value === theme
        : excludedThemes(node).every((excluded) => excluded.value !== theme),
    ),
  );
  return themes.length === 1 ? themes[0] : undefined;
}

/**
 * The theme in a condition such as Tailwind's `:where([data-theme=dark], [data-theme=dark] *)`, which is
 * how `dark:` classes on a Starlight site go by the page.
 *
 * @param {import('postcss-selector-parser').Node} node
 */
function conditionTheme(node) {
  if (node.type !== 'pseudo' || ![':where', ':is'].includes(node.value)) return undefined;
  const themes = node.nodes.map(({ nodes }) => {
    const end = nodes.findIndex(({ type }) => type === 'combinator');
    return themeOf(end < 0 ? nodes : nodes.slice(0, end));
  });
  return themes.every((theme) => theme === themes[0]) ? themes[0] : undefined;
}

/** @param {import('postcss-selector-parser').Selector} selector */
const subjectOf = ({ nodes }) => nodes.slice(nodes.findLastIndex(isCombinator) + 1);

/** @param {import('postcss-selector-parser').Node} node */
const isCombinator = (node) => node.type === 'combinator';

/**
 * Keeps what a selector is for out of the panels of the other theme.
 *
 * @param {import('postcss-selector-parser').Selector} selector
 * @param {string} theme
 */
function exclude(selector, theme) {
  const other = THEMES.find((it) => it !== theme);
  const exclusion = parser.pseudo({ value: `:not(:where(.sg-panel[data-theme="${other}"] *))` });
  const drawn = subjectOf(selector).find(parser.isPseudoElement);
  if (drawn) selector.insertBefore(drawn, exclusion);
  else selector.append(exclusion);
}

/**
 * @param {import('postcss-selector-parser').Selector} selector
 * @returns {import('postcss-selector-parser').Selector[] | undefined}
 */
function forPanels(selector) {
  const end = selector.nodes.findIndex(isCombinator);
  // Not a rule for the root itself.
  const page = end < 1 ? [] : selector.nodes.slice(0, end);
  const theme = page.length > 0 ? themeOf(page) : undefined;
  if (!theme) {
    const condition = subjectOf(selector).map(conditionTheme).find(Boolean);
    if (!condition) return undefined;
    exclude(selector, condition);
    return [selector];
  }

  const inPanel = page.some(isRoot) ? selector.clone() : undefined;
  inPanel?.nodes.slice(0, end).forEach((node) => {
    if (!isRoot(node)) return;
    const space = node.rawSpaceBefore;
    const panel = node.type === 'tag' ? 'div:where(.sg-panel)' : '.sg-panel';
    node.replaceWith(parser.tag({ value: panel, spaces: { before: space, after: '' } }));
  });

  exclude(selector, theme);
  return inPanel ? [selector, inPanel] : [selector];
}

/**
 * A stylesheet whose rules for one theme go by the panel in a style guide's panels, or nothing if it has
 * no such rules.
 *
 * @param {string} stylesheet
 * @returns {string | undefined}
 */
export function panelRules(stylesheet) {
  if (!stylesheet.includes('data-theme')) return undefined;
  const root = postcss.parse(stylesheet);
  let isChanged = false;
  root.walkRules(/data-theme/, (rule) => {
    const selectors = parser().astSync(rule.selector);
    const found = selectors.nodes.map((selector) => forPanels(selector) ?? selector);
    if (found.every((it) => !Array.isArray(it))) return;
    isChanged = true;
    rule.selector = found
      .flat()
      .map(String)
      .map((it) => it.trim())
      .join(', ');
  });
  return isChanged ? root.toString() : undefined;
}
