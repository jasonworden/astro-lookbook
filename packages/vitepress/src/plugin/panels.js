// VitePress puts light colors on `:root`, and turns dark on with the class `dark` on <html>. So a page
// has one theme, and a style guide shows both. This changes a site's CSS so that everything inside a
// panel looks as it does on a page of that panel's theme. Outside the panels, nothing changes.
//
// JavaScript and not TypeScript, as is index.js: Node loads both from the site's config, and it doesn't
// strip types from a package in node_modules.
import postcss from 'postcss';

/** @typedef {'light' | 'dark'} Theme */
/** @typedef {import('postcss').AtRule} AtRule */
/**
 * Part of a selector that's true of the root in one theme, such as `.dark`.
 *
 * @typedef {object} Marker
 * @property {string} text
 * @property {Theme} theme
 * @property {boolean} aboutPage Whether it can be about <html>. In `.x.dark` it isn't.
 */
/**
 * What's known of a selector on a page of one theme.
 *
 * @typedef {object} Match
 * @property {boolean} root Whether it can match the root.
 * @property {boolean} always Whether it always matches the root.
 * @property {boolean} anything Whether it can match anything at all.
 */
/**
 * @typedef {object} Selector
 * @property {(string | Marker)[]} parts
 * @property {number | undefined} end The index of the part with the subject's pseudo-element, if any.
 * @property {boolean} namesRoot Whether it's for the root itself, by name, not for something in it.
 * @property {boolean} onlyRoot Whether it's for nothing else.
 * @property {boolean} isTheme Whether it's for whatever has a theme, such as `.dark`, so for the root too.
 * @property {Record<Theme, Match>} match
 */

/** @type {Theme[]} */
const THEMES = ['dark', 'light'];
/**
 * @template T
 * @param {(theme: Theme) => T} make
 * @returns {Record<Theme, T>}
 */
const forThemes = (make) => ({ light: make('light'), dark: make('dark') });

/** Holds what `resets` unsets. It comes before every other layer, so whatever the site sets wins. */
const LAYER = 'lookbooklet';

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
  let isCompound = true;
  // Of the compound being read, the part between two combinators.
  let namesRoot = false;
  let onlyRoot = false;
  let hasTheme = false;
  let hasName = false;
  let match = forThemes(() => ({ root: true, always: true, anything: true }));

  /** @param {(theme: Theme) => Partial<Match>} known */
  const add = (known) => {
    for (const theme of THEMES) {
      const { root = true, always = false, anything = true } = known(theme);
      match[theme].root &&= root;
      match[theme].always &&= always;
      match[theme].anything &&= anything;
    }
  };
  const endCompound = () => {
    if (onlyRoot) add((theme) => ({ always: true, anything: match[theme].root }));
  };

  for (let at = 0; at < text.length;) {
    TOKEN.lastIndex = at;
    const found = TOKEN.exec(text);
    if (!found) return undefined;
    at = TOKEN.lastIndex;
    const [token] = found;
    const { combinator, attribute, pseudo, open } = found.groups ?? {};
    const theme = attribute && THEME_ATTRIBUTE.exec(attribute)?.[2]?.toLowerCase();

    if (combinator) {
      endCompound();
      // Only what has something in it can be <html>, which has no siblings.
      if (/^\s*>?\s*$/.test(combinator)) for (const marker of waiting) marker.aboutPage = true;
      waiting = [];
      isCompound = false;
      namesRoot = onlyRoot = hasTheme = hasName = false;
      match = forThemes((each) => ({ root: true, always: true, anything: match[each].anything }));
      end = undefined;
      parts.push(token);
    } else if (token === '.dark' || theme) {
      /** @type {Marker} */
      const marker = { text: token, theme: theme === 'light' ? 'light' : 'dark', aboutPage: false };
      parts.push(marker);
      waiting.push(marker);
      hasTheme = true;
      add((each) => ({ root: each === marker.theme, always: each === marker.theme }));
    } else if (open) {
      const close = closing(text, at);
      if (close < 0) return undefined;
      const inner = text.slice(at, close);
      at = close + 1;
      const name = pseudo?.toLowerCase();
      if (name && PSEUDO_ELEMENT.test(name)) end ??= parts.length;
      if (name !== ':is' && name !== ':where' && name !== ':not') {
        parts.push(`${token}${inner})`);
        add(() => ({}));
        continue;
      }
      const choices = [];
      parts.push(token);
      for (const [i, argument] of postcss.list.comma(inner).entries()) {
        const selector = read(argument);
        if (!selector) return undefined;
        if (i > 0) parts.push(', ');
        parts.push(...selector.parts);
        waiting.push(...selector.waiting);
        choices.push(selector);
      }
      parts.push(')');
      if (name === ':not') {
        add((each) => ({
          root: !choices.some((choice) => choice.match[each].always),
          always: !choices.some((choice) => choice.match[each].root),
        }));
        continue;
      }
      add((each) => ({
        root: choices.some((choice) => choice.match[each].root),
        always: choices.some((choice) => choice.match[each].always),
        anything: choices.some((choice) => choice.match[each].anything),
      }));
      namesRoot ||= choices.some((choice) => choice.namesRoot);
      onlyRoot ||= choices.every((choice) => choice.onlyRoot);
      hasTheme ||= choices.some((choice) => choice.isTheme);
      hasName ||= !choices.some((choice) => choice.namesRoot || choice.isTheme);
    } else if (/^(?:html|:root)$/i.test(token)) {
      namesRoot = onlyRoot = true;
      parts.push(token);
    } else {
      if (PSEUDO_ELEMENT.test(token)) end ??= parts.length;
      if (!token.startsWith(':')) hasName = true;
      add(() => ({}));
      parts.push(token);
    }
  }
  endCompound();

  const isElement = isCompound && end === undefined;
  if (!isElement) add(() => ({ root: false }));
  namesRoot &&= isElement;
  if (namesRoot) for (const marker of waiting) marker.aboutPage = true;
  const isTheme = isElement && hasTheme && !hasName;
  return { parts, end, namesRoot, onlyRoot: onlyRoot && isElement, isTheme, match, waiting };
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
 * for the panels of each theme, if it can match there. Any other stays.
 *
 * @param {string} text
 * @returns {string[]}
 */
function pageSelectors(text) {
  const selector = read(text);
  if (!selector || selector.namesRoot || !isAboutPage(selector)) return [text];
  const { parts, match, end = parts.length } = selector;
  const element = parts.slice(0, end);
  const pseudoElement = write(parts.slice(end));
  return [
    write(element) + OUTSIDE + pseudoElement,
    ...THEMES.filter((theme) => match[theme].anything).map(
      (theme) => write(element, theme) + inside(theme) + pseudoElement,
    ),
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
  if (!selector?.namesRoot) return [];
  if (!isAboutPage(selector)) return [`${text} :where(${PANEL})`];
  return THEMES.filter((theme) => selector.match[theme].anything).map(
    (theme) => `${write(selector.parts, theme)} :where(${panelOf(theme)})`,
  );
}

/**
 * What a rule says about the root, on a page of each theme.
 *
 * @param {string[]} selectors The rule's.
 */
function rootMatch(selectors) {
  const found = selectors.map(read).filter((selector) => selector?.namesRoot || selector?.isTheme);
  return forThemes((theme) => ({
    root: found.some((selector) => selector?.match[theme].root),
    always: found.some((selector) => selector?.match[theme].always),
  }));
}

const NESTING = new RegExp(String.raw`${STRING}|\\[^]|&`, 'g');
/** `&div` and `&-suffix`, where `:is()` can't go. */
const JOINED = new RegExp(String.raw`${STRING}|\\[^]|(?<joined>&[\w-])`, 'g');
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
      if ([...node.selector.matchAll(JOINED)].some(({ groups }) => groups?.joined))
        return undefined;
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
 * The rules that stand on their own: not keyframes, and not inside another rule.
 *
 * @param {import('postcss').Root} root
 */
function outerRules(root) {
  /** @type {import('postcss').Rule[]} */
  const rules = [];
  root.walkRules((rule) => {
    const isInner = around(rule).some(
      (node) => node.type === 'rule' || /keyframes$/i.test(/** @type {AtRule} */ (node).name),
    );
    if (!isInner) rules.push(rule);
  });
  return rules;
}

/**
 * The rules and at-rules that a rule is inside.
 *
 * @param {import('postcss').Rule} rule
 */
function around(rule) {
  const nodes = [];
  for (let node = rule.parent; node && node.type !== 'root'; node = node.parent) nodes.push(node);
  return nodes;
}

/** @param {import('postcss').Container} node */
const isLayer = (node) =>
  node.type === 'atrule' && /^layer$/i.test(/** @type {AtRule} */ (node).name);

/** @param {import('postcss').Rule} rule */
const tokensOf = (rule) =>
  rule.nodes.filter((node) => node.type === 'decl' && node.prop.startsWith('--'));

/**
 * The custom properties that a file always sets on the root of a page of each theme.
 *
 * @param {import('postcss').Root} root
 */
function rootTokens(root) {
  const names = forThemes(() => /** @type {Set<string>} */ (new Set()));
  for (const rule of outerRules(root)) {
    const tokens = tokensOf(rule);
    if (tokens.length === 0) continue;
    // Any other at-rule may not apply.
    if (!around(rule).every(isLayer)) continue;
    const match = rootMatch(rule.selectors);
    for (const theme of THEMES) {
      if (match[theme].always) for (const { prop } of tokens) names[theme].add(prop);
    }
  }
  return names;
}

/**
 * Unsets, in the panels of the other theme, what a rule sets on the root in only one. A panel would
 * inherit it from a page of that theme. These go in `LAYER`, because another file may set the token for
 * the other theme, in a layer or with no specificity, and that has to win.
 *
 * @param {import('postcss').Rule} rule
 * @param {import('postcss').Container[]} groups What the rule is inside, from the inside out.
 * @param {Record<Theme, Set<string>>} known What the file sets in each theme anyway.
 * @returns {import('postcss').ChildNode[]}
 */
function resets(rule, groups, known) {
  const tokens = tokensOf(rule);
  if (tokens.length === 0) return [];
  const match = rootMatch(rule.selectors);
  if (!THEMES.some((theme) => match[theme].root)) return [];
  return THEMES.filter((theme) => !match[theme].root).flatMap((theme) => {
    // The kit gives every panel its own, so none is inherited.
    const missing = tokens.filter(({ prop }) => !known[theme].has(prop) && !/^--sg-/.test(prop));
    if (missing.length === 0) return [];
    /** @type {import('postcss').Container} */
    let reset = postcss.rule({ selector: `:where(${panelOf(theme)})` });
    reset.append(missing.map(({ prop }) => postcss.decl({ prop, value: 'initial' })));
    for (const group of groups) {
      if (!isLayer(group)) reset = group.clone({ nodes: [] }).append(reset);
    }
    return [/** @type {import('postcss').ChildNode} */ (reset)];
  });
}

/**
 * Changes the rules that a panel needs changed.
 *
 * @param {import('postcss').Root} root
 * @param {Record<Theme, Set<string>>} known As in `resets`.
 * @param {import('postcss').Container[]} [outside] What `root` will be inside, from the inside out.
 * @returns {{ changed: boolean, unset: import('postcss').ChildNode[] }} Whether there were any, and
 *   what goes in `LAYER`.
 */
function change(root, known, outside = []) {
  let changed = false;
  const unset = [];
  for (const rule of outerRules(root)) {
    const groups = [...around(rule), ...outside];
    // If its nesting can't be written out, the rule's own selectors and declarations still count.
    const flat = rule.nodes.some(isBlock) && unnest(rule.nodes, rule.selectors);
    if (flat) {
      const inner = change(flat, known, groups);
      unset.push(...inner.unset);
      if (!inner.changed) continue;
      rule.replaceWith(flat);
      changed = true;
      continue;
    }

    unset.push(...resets(rule, groups, known));

    const panels = rule.selectors.flatMap(panelSelectors);
    const tokens = tokensOf(rule);
    if (panels.length > 0 && tokens.length > 0) {
      const copy = rule.clone({ nodes: [], selectors: panels });
      copy.append(tokens.map((token) => token.clone()));
      rule.after(copy);
      changed = true;
    }

    const selectors = rule.selectors.flatMap(pageSelectors);
    if (selectors.join() !== rule.selectors.join()) {
      rule.selectors = selectors;
      changed = true;
    }
  }
  return { changed, unset };
}

/**
 * Names `LAYER` before the file's own layers, because layers count in the order they are first named.
 * It's a statement, which may come before an `@import`.
 *
 * @param {import('postcss').Root} root
 */
function nameLayer(root) {
  const statement = postcss.atRule({ name: 'layer', params: LAYER });
  const { first } = root;
  if (first?.type === 'atrule' && /^charset$/i.test(first.name)) first.after(statement);
  else root.prepend(statement);
}

/**
 * A site's CSS, changed so that each of the style guide's panels looks as a page of its theme does.
 *
 * - Custom properties on the root are repeated on the panels, which would otherwise inherit the
 *   page's. One that only the page's theme sets is unset in the other's panels.
 * - A rule for something inside a page of one theme, such as `.dark .x`, applies in the panels of that
 *   theme, and not in the other's.
 *
 * @param {string} css
 * @returns {string | undefined} `undefined` when there is nothing to change.
 * @throws {import('postcss').CssSyntaxError} When the CSS has a mistake that stops PostCSS.
 */
export function forPanels(css) {
  // The CSS may name a source map, which PostCSS would try to read.
  const root = postcss.parse(css, { map: false });
  const { changed, unset } = change(root, rootTokens(root));
  if (unset.length > 0) root.append(postcss.atRule({ name: 'layer', params: LAYER, nodes: unset }));
  let hasLayers = false;
  root.walkAtRules(/^layer$/i, () => void (hasLayers = true));
  // Even with nothing to unset here: another file may have something.
  if (hasLayers) nameLayer(root);
  return changed || hasLayers ? root.toString() : undefined;
}
