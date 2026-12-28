import postcss from 'postcss';

const SLOTS = '.sg-logo, .sg-actions, .sg-links, .sg-intro, .sg-note, .sg-footer-site';

/** An element that VitePress resets, alone in a selector. */
const RESET = /^(?:h[1-6]|p|ol|ul|a)$/;

/** What the reset takes away from them. Its other rules, such as the one that lets long words wrap, are
 * welcome here too. */
const TAKEN = new Set(['margin', 'text-decoration']);

/**
 * Whether a module is the reset of VitePress's default theme.
 *
 * @param {string} id
 */
export const isBaseStyle = (id) =>
  /\/vitepress\/dist\/client\/theme-default\/styles\/base\.css(?:$|\?)/.test(id);

/**
 * Keeps VitePress's reset away from headings, paragraphs, lists and links in the style guide's `intro`,
 * `note` and `footer` slots, so that they look as browsers draw them. A stylesheet that gave those looks back would
 * have to outweigh the reset, and then some of the site's own rules too. This way any rule of the site's
 * wins. Returns nothing if there's no such reset in it.
 *
 * @param {string} css
 */
export function forSlots(css) {
  const root = postcss.parse(css);
  let isFound = false;
  root.walkRules((rule) => {
    if (!rule.some((node) => node.type === 'decl' && TAKEN.has(node.prop))) return;
    rule.selectors = rule.selectors.map((selector) => {
      if (!RESET.test(selector)) return selector;
      isFound = true;
      return `${selector}:where(:not(:is(${SLOTS}) *))`;
    });
  });
  if (!isFound) return undefined;
  // The reset sets the page's lines to a height in pixels, which is too low for a heading's own size.
  root.append(`:where(${SLOTS}) :where(h1, h2, h3, h4, h5, h6) { line-height: normal; }`);
  return root.toString();
}
