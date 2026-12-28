// VitePress puts light colors on `:root`, and turns dark on with the class `dark` on <html>. So a page
// has one theme, and a style guide shows both. This changes a site's CSS so that everything inside a
// panel looks as it does on a page of that panel's theme. Outside the panels, nothing changes.
//
// JavaScript and not TypeScript, as is index.js: Node loads both from the site's config, and it doesn't
// strip types from a package in node_modules.
import postcss from 'postcss';

/** @typedef {'light' | 'dark'} Theme */
/**
 * Part of a selector that's true of the root in one theme, such as `.dark`.
 *
 * @typedef {object} Marker
 * @property {string} text
 * @property {Theme} theme
 * @property {boolean} aboutPage Whether it can be about <html>. In `.x.dark` it isn't.
 */
/**
 * @typedef {object} Selector
 * @property {(string | Marker)[]} parts
 * @property {number | undefined} end The index of the part with the subject's pseudo-element, if any.
 * @property {boolean} isRoot Whether it's for the root itself, not for something in it.
 */

const PANEL = '[data-sg-panel]';
/** @param {Theme} theme */
const panelOf = (theme) => `[data-sg-panel='${theme}']`;
// All in `:where()`, so that no selector gets more specific. A panel counts as inside itself.
const OUTSIDE = `:where(:not(${PANEL}, ${PANEL} *))`;
/** @param {Theme} theme */
const inside = (theme) => `:where(${panelOf(theme)}, ${panelOf(theme)} *)`;

const NAME = String.raw`(?:[\w-]|[^\0-\x7f]|\\(?:[\da-f]{1,6}\s?|[^\da-f]))+`;
const STRING = String.raw`"(?:[^"\\]|\\[^])*"|'(?:[^'\\]|\\[^])*'`;
const TOKEN = new RegExp(
  [
    String.raw`(?<combinator>\s*(?:\|\||[>+~])\s*|\s+)`,
    String.raw`(?<attribute>\[(?:${STRING}|\\[^]|[^\]"'\\])*\])`,
    String.raw`(?<pseudo>::?${NAME})(?<open>\()?`,
    String.raw`[.#]?${NAME}|[*&|]`,
  ].join('|'),
  'yi',
);
const PARENTHESES = new RegExp(String.raw`${STRING}|\\[^]|[()]`, 'g');
const THEME_ATTRIBUTE = /^\[\s*data-theme\s*=\s*(["']?)(light|dark)\1\s*(?:[is]\s*)?\]$/i;
const PSEUDO_ELEMENT = /^(?:::|:(?:before|after|first-line|first-letter)$)/i;

/**
 * The end of the parentheses that open just before `start`.
 *
 * @param {string} text
 * @param {number} start
 */
function closing(text, start) {
  let depth = 1;
  PARENTHESES.lastIndex = start;
  for (let match; (match = PARENTHESES.exec(text));) {
    if (match[0] === '(') depth++;
    if (match[0] === ')' && --depth === 0) return match.index;
  }
  return -1;
}

/**
 * Reads one selector, with no commas outside parentheses. Gives `undefined` for one it doesn't know.
 *
 * @param {string} text
 * @returns {(Selector & { waiting: Marker[] }) | undefined}
 */
function read(text) {
  /** @type {Selector['parts']} */
  const parts = [];
  /**
   * The markers with no combinator after them yet.
   *
   * @type {Marker[]}
   */
  let waiting = [];
  /** @type {number | undefined} */
  let end;
  let isRoot = false;
  let isCompound = true;

  for (let at = 0; at < text.length;) {
    TOKEN.lastIndex = at;
    const match = TOKEN.exec(text);
    if (!match) return undefined;
    at = TOKEN.lastIndex;
    const [token] = match;
    const { combinator, attribute, pseudo, open } = match.groups ?? {};
    const theme = attribute && THEME_ATTRIBUTE.exec(attribute)?.[2]?.toLowerCase();

    if (combinator) {
      // Only what has something in it can be <html>, which has no siblings.
      if (/^\s*>?\s*$/.test(combinator)) for (const marker of waiting) marker.aboutPage = true;
      waiting = [];
      isCompound = false;
      end = undefined;
      parts.push(token);
    } else if (token === '.dark' || theme) {
      /** @type {Marker} */
      const marker = { text: token, theme: theme === 'light' ? 'light' : 'dark', aboutPage: false };
      parts.push(marker);
      waiting.push(marker);
    } else if (open) {
      const close = closing(text, at);
      if (close < 0) return undefined;
      const inner = text.slice(at, close);
      at = close + 1;
      const name = pseudo?.toLowerCase();
      if (name && PSEUDO_ELEMENT.test(name)) end ??= parts.length;
      if (name !== ':is' && name !== ':where' && name !== ':not') {
        parts.push(`${token}${inner})`);
        continue;
      }
      parts.push(token);
      for (const [i, argument] of postcss.list.comma(inner).entries()) {
        const selector = read(argument);
        if (!selector) return undefined;
        if (i > 0) parts.push(', ');
        parts.push(...selector.parts);
        waiting.push(...selector.waiting);
        if (selector.isRoot && name !== ':not') isRoot = true;
      }
      parts.push(')');
    } else {
      if (/^(?:html|:root)$/i.test(token)) isRoot = true;
      if (PSEUDO_ELEMENT.test(token)) end ??= parts.length;
      parts.push(token);
    }
  }

  isRoot &&= isCompound && end === undefined;
  if (isRoot) for (const marker of waiting) marker.aboutPage = true;
  return { parts, end, isRoot, waiting };
}

/**
 * Writes a selector as it was, or as it would be on a page of `theme`: a marker of that theme is true of
 * the root, and one of the other isn't, whichever theme the page has. Each is as specific as it was.
 *
 * @param {Selector['parts']} parts
 * @param {Theme} [theme]
 */
const write = (parts, theme) =>
  parts
    .map((part) => {
      if (typeof part === 'string') return part;
      if (!theme || !part.aboutPage) return part.text;
      return part.theme === theme ? `:is(${part.text}, :root)` : `${part.text}:where(:not(:root))`;
    })
    .join('');

/** @param {Selector} selector */
const isAboutPage = ({ parts }) => parts.some((part) => typeof part !== 'string' && part.aboutPage);

/**
 * A selector for something in a page of one theme becomes three: as it is, outside the panels, and one
 * for the panels of each theme. Any other stays.
 *
 * @param {string} text
 * @returns {string[]}
 */
function pageSelectors(text) {
  const selector = read(text);
  if (!selector || selector.isRoot || !isAboutPage(selector)) return [text];
  const { parts, end = parts.length } = selector;
  const element = parts.slice(0, end);
  const pseudoElement = write(parts.slice(end));
  return [
    write(element) + OUTSIDE + pseudoElement,
    write(element, 'dark') + inside('dark') + pseudoElement,
    write(element, 'light') + inside('light') + pseudoElement,
  ];
}

/**
 * The panels that take the custom properties of a rule for the root.
 *
 * @param {string} text
 * @returns {string[]}
 */
function panelSelectors(text) {
  const selector = read(text);
  if (!selector?.isRoot) return [];
  if (!isAboutPage(selector)) return [`${text} :where(${PANEL})`];
  return [
    `${write(selector.parts, 'dark')} :where(${panelOf('dark')})`,
    `${write(selector.parts, 'light')} :where(${panelOf('light')})`,
  ];
}

const NESTING = new RegExp(String.raw`${STRING}|\\[^]|&`, 'g');
/** The at-rules that mean the same around a rule as inside it. */
const GROUP = /^(?:media|supports|container|layer|starting-style)$/i;

/** @param {import('postcss').ChildNode} node */
const isBlock = (node) => node.type === 'rule' || (node.type === 'atrule' && !!node.nodes);

/**
 * What's in a rule with its nesting written out, as `:is()` in place of `&`, which is what it means.
 * Gives `undefined` when that isn't possible.
 *
 * @param {import('postcss').ChildNode[]} nodes
 * @param {string[]} selectors The rule's.
 * @returns {import('postcss').Root | undefined}
 */
function unnest(nodes, selectors) {
  const root = postcss.root();
  const parent = `:is(${selectors.join(', ')})`;
  /** @type {import('postcss').Rule | undefined} */
  let declarations;
  for (const node of nodes) {
    if (!isBlock(node)) {
      // A new rule after each block, to keep the order.
      if (!declarations) root.append((declarations = postcss.rule({ selectors })));
      declarations.append(node.clone());
      continue;
    }
    declarations = undefined;
    if (node.type === 'rule') {
      // `&div` and `&-suffix`, where `:is()` can't go.
      if (/&[\w-]/.test(node.selector)) return undefined;
      const inner = unnest(
        node.nodes,
        node.selectors.map((selector) => {
          let isRelative = true;
          const written = selector.replace(NESTING, (match) => {
            if (match !== '&') return match;
            isRelative = false;
            return parent;
          });
          return isRelative || /^[>+~]/.test(selector) ? `${parent} ${written}` : written;
        }),
      );
      if (!inner) return undefined;
      root.append(inner);
    } else if (node.type === 'atrule') {
      const inner = GROUP.test(node.name) && unnest(node.nodes ?? [], selectors);
      if (!inner) return undefined;
      const group = node.clone({ nodes: [] });
      group.append(inner);
      root.append(group);
    }
  }
  return root;
}

/**
 * Whether the rule is a keyframe, or is inside another rule.
 *
 * @param {import('postcss').Rule} rule
 */
function isInner(rule) {
  for (let node = rule.parent; node && node.type !== 'root'; node = node.parent) {
    if (node.type === 'rule') return true;
    if (node.type === 'atrule' && 'name' in node && /keyframes$/i.test(String(node.name)))
      return true;
  }
  return false;
}

/**
 * Changes the rules that a panel needs changed, and says whether there were any.
 *
 * @param {import('postcss').Root} root
 * @returns {boolean}
 */
function change(root) {
  /** @type {import('postcss').Rule[]} */
  const rules = [];
  root.walkRules((rule) => {
    if (!isInner(rule)) rules.push(rule);
  });

  let changed = false;
  for (const rule of rules) {
    if (rule.nodes.some(isBlock)) {
      const flat = unnest(rule.nodes, rule.selectors);
      if (!flat || !change(flat)) continue;
      rule.replaceWith(flat);
      changed = true;
      continue;
    }

    const panels = rule.selectors.flatMap(panelSelectors);
    const tokens = rule.nodes.filter((node) => node.type === 'decl' && node.prop.startsWith('--'));
    if (panels.length > 0 && tokens.length > 0) {
      const copy = rule.clone({ nodes: [], selectors: panels });
      copy.append(tokens.map((token) => token.clone()));
      rule.after(copy);
      changed = true;
    }

    const selectors = rule.selectors.flatMap(pageSelectors);
    if (selectors.length > rule.selectors.length) {
      rule.selectors = selectors;
      changed = true;
    }
  }
  return changed;
}

/**
 * A site's CSS, changed so that each of the style guide's panels looks as a page of its theme does.
 *
 * - Custom properties on the root are repeated on the panels, which would otherwise inherit the
 *   page's.
 * - A rule for something inside a page of one theme, such as `.dark .x`, applies in the panels of that
 *   theme, and not in the other's.
 *
 * @param {string} css
 * @returns {string | undefined} `undefined` when there is nothing to change.
 */
export function forPanels(css) {
  // The CSS may name a source map, which PostCSS would try to read.
  const root = postcss.parse(css, { map: false });
  return change(root) ? root.toString() : undefined;
}
