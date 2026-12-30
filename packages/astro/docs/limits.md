# Known limits

Part of the [astro-lookbooklet docs](../README.md#docs).

## Theme limits

- A site that only uses `prefers-color-scheme` shows the same theme in both panels.
- `theme` on a `StyleGuide` is for a site with no other theme. It doesn't turn that theme on, so on a site
  with two, the panel can show the other.
- With Tailwind's `dark` class on `<html>`, `dark:` styles also apply inside the light panel.

## Example limits

- A function has to be the whole example. Put any markup around it inside the function.
- A function in a `plain` story isn't given a theme.
- Examples share the page with the kit. One with `position: fixed` isn't kept inside its panel.
- With two themes, each example is drawn twice. So a landmark, such as a `<nav>`, is there twice with one
  name, and axe reports `landmark-unique`. That's advice, not a WCAG failure. To give each its own name, put
  the theme in it with [a function](components.md#examples), as in
  ``{(theme: Theme) => <nav aria-label={`Pages, ${theme}`}>…</nav>}``. A component that names itself, such as
  Starlight's note, can't have two names.
- Radio buttons get names and ids of their own in each panel, so tabs that are made of them work in both.
  That takes JavaScript.

## Title and id limits

- Two groups can't share a title. Two stories can, if you give one of them an `id`.
- Titles clash when they make the same id. "A & B" and "A B" both make `a-b`.
- Two stories can't share an id. `main` and `introduction` are taken by the kit.
- A title needs a letter or a number to make an id from. A story can set its `id` instead.
- Write a title with the characters themselves, such as `A & B`, not `A &amp; B`. Astro keeps an entity as it's written, and Vue, in vitepress-lookbooklet, decodes it.

The build stops with an error that names the title when one of these goes wrong.

## CSS limits

- Selectors with an id, and `!important`, still reach the kit's parts.
- Your `::first-line` styles still reach the kit's titles and labels. So do `::first-letter` styles on
  anything but `p` and `h2`.
- The kit's text also keeps a few styles that it takes from `<body>`, such as `direction`,
  `writing-mode`, `visibility` and `user-select`.
- The kit is sized in `rem`. If your site changes the root font size, the kit scales with it.
- If your `<body>` keeps line breaks, as `white-space: pre-line` does, a box around the `StyleGuide` can
  leave a gap above it.

## Not tested yet

- React, Vue and Svelte components in an example.
- Astro's `<ClientRouter />`.

## Browser support

The page is written for browsers that have
[Baseline 2026](https://web.dev/baseline) features, and lint checks that. An older browser may draw it
with parts missing. That goes for the style guide page only: the kit adds nothing to your other pages.

### Why 2026

The contrast tips and the menu under the title are placed with
[CSS anchor positioning](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_anchor_positioning), which
became Baseline in 2026. With that target, they need no script to place them and no fallback.

A year is a fixed list. A feature that becomes Baseline in 2027 is outside it, so what the kit asks of a
browser doesn't change with each browser release. The plan is to stay on 2026.
[Which Baseline?](https://jasonworden.com/blog/which-baseline/) has more on choosing a target.
