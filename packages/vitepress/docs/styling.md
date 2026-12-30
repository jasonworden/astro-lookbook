# Colors, fonts and CSS

Part of the [vitepress-lookbooklet docs](../README.md#docs).

## Colors and fonts

The kit has its own colors and fonts, for both themes. They're the same as astro-lookbooklet's. To use
VitePress's instead, import the theme stylesheet in your theme:

```ts
// .vitepress/theme/index.ts
import DefaultTheme from "vitepress/theme";
import "vitepress-lookbooklet/theme.css";

export default DefaultTheme;
```

To set your own, set these on `.sg-theme`:

```css
.sg-theme {
  --sg-accent: var(--link);
  --sg-font: Georgia, serif;
}
```

That class is on the app and on every panel, so each one uses its own theme's values. Set them outside
any `@layer`. The defaults win over a rule in a layer.

| Token                  | What it's for                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| `--sg-page`            | The background of the page and the panels.                                                   |
| `--sg-text`            | Text. Lines and tints are made from it too.                                                  |
| `--sg-muted`           | Quieter text, such as the subtitle.                                                          |
| `--sg-heading`         | Headings.                                                                                    |
| `--sg-accent`          | What you click, and focus rings.                                                             |
| `--sg-on-accent`       | Text on the accent color.                                                                    |
| `--sg-mark`            | The section being read, its group, the banners, passing badges and found words.              |
| `--sg-fail`            | Failing badges.                                                                              |
| `--sg-font`            | The kit's own text.                                                                          |
| `--sg-font-heading`    | Headings, the groups in the sidebar and the toolbar's buttons. `--sg-font` by default.       |
| `--sg-font-code`       | Badges, hex values and panel labels.                                                         |
| `--sg-band`            | The background of a group's banner. It fades out to the end by default.                      |
| `--sg-band-text`       | The title on it.                                                                             |
| `--sg-band-edge`       | The line under it, as a gradient.                                                            |
| `--sg-band-edge-width` | How thick that line is. `4px` by default.                                                    |
| `--sg-band-handle`     | `block` draws a small square on that line, like a node in a diagram. It's `none` by default. |
| `--sg-band-height`     | The least height of the banner. `4.5rem` by default.                                         |
| `--sg-band-padding`    | The space over and under the title in it. `0.75rem` by default.                              |
| `--sg-hash`            | The `#` beside a section's title, until you point at it. `--sg-muted` by default.            |
| `--sg-tray`            | The case of a [`Palette`](components.md#palette) with the `tray` look.                       |
| `--sg-tray-text`       | The names on it.                                                                             |
| `--sg-tray-rim`        | The metal around it and around each pan.                                                     |

The default colors pass WCAG AA. Check your own on `--sg-page`, because the kit doesn't. Where it puts
`--sg-accent`, `--sg-mark` or `--sg-fail` on a tint, such as a badge, it moves the color toward `--sg-text` so
that it still passes. The `#` is only a decoration,
because the link's name is the title, so it can be paler than text.

The banner's three sizes are lengths, such as `3px` or `0`. Any other value, such as `thin` or `10%`,
counts as the default. Use `px` or `rem`, because `em` goes by the text size of the `.sg-theme` element, not
the title's.

A link to a group's first section leaves room for a banner with a title on one line. When a title wraps,
the top of the banner can end up under the toolbar.

For example, this takes the background away, and draws a thin line close under the title. It starts at
a square, and fades out to the end:

```css
.sg-theme {
  --sg-band: none;
  --sg-band-edge: linear-gradient(90deg, transparent 1.25rem, var(--sg-mark) 1.25rem, transparent);
  --sg-band-edge-width: 3px;
  --sg-band-handle: block;
  --sg-band-height: 0;
  --sg-band-padding: 0.6rem;
  --sg-hash: color-mix(in srgb, var(--sg-muted) 40%, transparent);
}
```

That's for text that goes from left to right. The square moves to the other side in right-to-left text,
but a gradient doesn't, so use `270deg` there. The default `--sg-band` and `--sg-band-edge` are `90deg`
gradients too.

## Your CSS and the kit's

Styles for bare elements, such as `button`, `nav a:hover` or `*`, don't change the kit's own parts.
Your examples, and whatever you put in a slot, keep them. Text in both takes its font from your
`<body>`, but not its color. The background and the text color behind them are the kit's, in panels,
slots and `plain` stories. A color that you set on an element itself still applies.

VitePress's default theme makes every heading the size of its text, takes the space from between
paragraphs, and makes links look like the text around them. In the style guide's named slots, the
plugin keeps that reset off headings, paragraphs, lists and links, so they have the browser's usual look.
Any rule of yours wins over that. Examples are left alone: they show what your site has.

The app fills the window. So on this page the kit resets the size, spacing, border, position and layout
of `<html>`, `<body>` and every other box around the app, and hides their `::before` and `::after`.

The default theme of VitePress 1 sets the text size of `<html>` to `16px`, so a reader's own text size is
ignored. The kit is sized in `rem`, so it ignores it too. VitePress 2 leaves that size alone. To use the
reader's size on the style guide with VitePress 1:

```css
html:has(.sg-app) {
  font-size: 100%;
}
```

Class names that start with `sg-` are the kit's. Use them only to reach what you put inside, such as
`.sg-links a`.
