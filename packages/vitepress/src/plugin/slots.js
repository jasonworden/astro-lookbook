import postcss from 'postcss';

const SLOTS = '.sg-intro, .sg-note';

/** An element that VitePress resets, alone in a selector. */
const RESET = /^(?:h[1-6]|p|ol|ul)$/;

/**
 * Whether a module is the reset of VitePress's default theme.
 *
 * @param {string} id
 */
export const isBaseStyle = (id) =>
  /\/vitepress\/dist\/client\/theme-default\/styles\/base\.css(?:$|\?)/.test(id);

/**
 * Keeps VitePress's reset away from headings, paragraphs and lists in the style guide's `intro` and
 * `note` slots, so that they have the sizes and the space that browsers give them. A stylesheet that
 * gave those back would have to outweigh the reset, and then some of the site's own rules too. This way
 * any rule of the site's wins.
 *
 * @param {string} css
 */
export function forSlots(css) {
  const root = postcss.parse(css);
  root.walkRules((rule) => {
    // One more rule for them lets long words wrap, which is welcome here too.
    if (!rule.some((node) => node.type === 'decl' && node.prop === 'margin')) return;
    rule.selectors = rule.selectors.map((selector) =>
      RESET.test(selector) ? `${selector}:where(:not(:is(${SLOTS}) *))` : selector,
    );
  });
  // The reset sets the page's lines to a height in pixels, which is too low for a heading's own size.
  root.append(`:where(${SLOTS}) :where(h1, h2, h3, h4, h5, h6) { line-height: normal; }`);
  return root.toString();
}
