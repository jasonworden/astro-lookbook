# Known limits

Part of the [vitepress-lookbooklet docs](../README.md#docs).

## Theme limits

- A site that only uses `prefers-color-scheme` shows the same theme in both panels.
- `theme` on a `StyleGuide` is for a site with no other theme. It doesn't turn that theme on, so on a site
  with two, the page around the panels can show the other.
- The plugin copies custom properties from `:root` and `html` only. Ones that change with the theme on
  `body` or on a wrapper show the page's theme in both panels. Move them to `:root` and `.dark`.
- It doesn't see CSS in `public/`, or CSS that a script adds.
- Some selectors are left as they are: `.dark + .x`, `.dark ~ .x`, `:has(.dark …)`, `:host(.dark)`, and
  other ways to say dark, such as `.dark-mode` or `[class~='dark']`.
- On the root, only custom properties are copied. Other declarations, such as `color-scheme` on
  `html.dark`, aren't. The kit sets `color-scheme` on each panel.
- Some nesting can't be written out, such as `&div`, or `&` inside `@scope`. A theme selector inside it
  follows the page's theme.
- A rule with `data-theme="light"` or `data-theme="dark"` counts, even on a site that never sets that
  attribute. It applies in the panels.
- A remote `@import` with `layer()`, such as `@import url("https://…") layer(vendor);`, ranks below the
  reset that the plugin adds to panels. If your CSS sets one of its tokens for one theme only, the other
  theme's panel doesn't get the remote value.

## Example limits

- Examples share the page with the kit. One with `position: fixed` isn't kept inside its panel.
- With two themes, each example is drawn twice, so give its ids the theme, as "Text field" does in [the README's page](../README.md#a-complete-page).
- Radio buttons get names and ids of their own in each panel, so tabs that are made of them, such as
  VitePress's code groups, work in both. That takes JavaScript.
- A landmark, such as a `<nav>`, is there twice with one name for the same reason, and axe reports
  `landmark-unique`. That's advice, not a WCAG failure. To give each its own name, put the theme in it with
  [the slot's `theme`](components.md#examples), as in ``<nav :aria-label="`Pages, ${theme}`">``. A component
  that names itself can't have two names.

## Title and id limits

- Two groups can't share a title. Two stories can, if you give one of them an `id`.
- Titles clash when they make the same id. "A & B" and "A B" both make `a-b`.
- Two stories can't share an id. `main` and `introduction` are taken by the kit.
- A title needs a letter or a number to make an id from. A story can set its `id` instead.
- Write a title with the characters themselves, such as `A & B`, not `A &amp; B`. Vue decodes an entity, and Astro, in astro-lookbooklet, keeps it as it's written.

`vitepress build` stops with an error that names the title when one of these goes wrong. In
`vitepress dev`, the error is in the browser's console.

## CSS limits

- Selectors with an id, and `!important`, still reach the kit's parts.
- Your `::first-line` styles still reach the kit's titles and labels. So do `::first-letter` styles on
  anything but `p` and `h2`.
- The kit's text also keeps a few styles that it takes from `<body>`, such as `direction`,
  `writing-mode`, `visibility` and `user-select`.
- The kit is sized in `rem`. If your site changes the root font size, the kit scales with it.
- If your `<body>` keeps line breaks, as `white-space: pre-line` does, a box around the `StyleGuide` can
  leave a gap above it.

## VitePress limits

- VitePress 2 is an alpha, and the kit is tested with one version of it: 2.0.0-alpha.21. A later one can
  break the style guide. If it resets margins in a way that the plugin can't [keep off your
  slots](./styling.md#your-css-and-the-kits), the build warns you.
- In MPA mode (`mpa: true`), VitePress leaves the scripts out. So there's no Examples control and no
  search, and badges show "–".
- A relative `base`, such as `./`, doesn't work with VitePress 1, which doesn't support one. It works with
  VitePress 2.
- Going Back to the first page that was opened can make VitePress draw it again. It ends in the right
  place.

## Not tested yet

- Firefox and Safari. The browser tests run in Chromium only.
- The oldest versions that it allows, Vue 3.5.13 and VitePress 1.6.0.

## Browser support

The page is written for browsers that have [Baseline 2026](https://web.dev/baseline) features, and lint
checks that. An older browser may draw it with parts missing. That goes for the style guide page only.

### Why 2026

The contrast tips and the menu under the title are placed with
[CSS anchor positioning](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_anchor_positioning), which
became Baseline in 2026. With that target, they need no script to place them and no fallback.

A year is a fixed list. A feature that becomes Baseline in 2027 is outside it, so what the kit asks of a
browser doesn't change with each browser release. The plan is to stay on 2026.
[Which Baseline?](https://jasonworden.com/blog/which-baseline/) has more on choosing a target.
