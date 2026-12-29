import postcss from 'postcss';

const SLOTS = '.sg-logo, .sg-actions, .sg-links, .sg-intro, .sg-note, .sg-footer-site';

/** An element whose look VitePress takes away, alone in a selector. */
const RESET = /^(?:h[1-6]|p|ol|ul|a|hr)$/;

/** What makes that look. The reset's other rules, such as the one that lets long words wrap, are welcome
 * in the slots too. */
const LOOK = new Set([
  'margin',
  'text-decoration',
  'font-size',
  'font-weight',
  'list-style',
  'border-top-width',
]);

/** The text that browsers put space around, or a line. A button or an image isn't here: a site's own
 * components count on the reset for those. */
const SPACED = 'h1, h2, h3, h4, h5, h6, p, ol, ul, dl, dd, pre, hr';
const SPACE = new Set(['margin', 'padding', 'border']);

/**
 * Whether a module is the reset of VitePress's default theme.
 *
 * @param {string} id
 */
export const isBaseStyle = (id) =>
  /\/vitepress\/dist\/client\/theme-default\/styles\/base\.css(?:$|\?)/.test(id);

/**
 * Keeps VitePress's reset away from headings, paragraphs, lists and links in the style guide's named
 * slots, so that they look as browsers draw them. A stylesheet that gave those looks back would have to
 * outweigh the reset, and then some of the site's own rules too. This way any rule of the site's wins.
 *
 * VitePress 1 resets each element by its name. VitePress 2 has Tailwind's reset, in a layer: it takes the
 * space around everything with one rule for `*`, and the rest by name.
 *
 * Returns nothing if no reset of margins is in it, because then it's one that this doesn't know.
 *
 * @param {string} css
 */
export function forSlots(css) {
  const root = postcss.parse(css);
  /**
   * Where the reset of margins is: the file itself, or its layer.
   *
   * @type {import('postcss').Container | undefined}
   */
  let place;
  root.walkRules((rule) => {
    /** @param {Set<string>} props */
    const sets = (props) =>
      rule.nodes.filter((node) => node.type === 'decl' && props.has(node.prop));
    if (rule.selectors.includes('*')) {
      const space = sets(SPACE);
      if (!space.some(({ prop }) => prop === 'margin')) return;
      place = rule.parent;
      // The rest of the rule, such as `box-sizing`, still goes for everything.
      const apart = rule.cloneAfter({ nodes: [] });
      apart.append(space);
      apart.selectors = rule.selectors.map((selector) =>
        selector === '*' ? `*:where(:not(:is(${SLOTS}) :is(${SPACED})))` : selector,
      );
      return;
    }
    const look = sets(LOOK);
    if (look.length === 0) return;
    rule.selectors = rule.selectors.map((selector) => {
      if (!RESET.test(selector)) return selector;
      if (look.some(({ prop }) => prop === 'margin')) place = rule.parent;
      return `${selector}:where(:not(:is(${SLOTS}) *))`;
    });
  });
  if (!place) return undefined;
  // The reset sets the page's lines to a height that goes with its text, not with a heading's own size.
  place.append(`:where(${SLOTS}) :where(h1, h2, h3, h4, h5, h6) { line-height: normal; }`);
  return root.toString();
}
