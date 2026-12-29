# Colors, fonts and CSS

Part of the [astro-lookbooklet docs](../README.md#docs).

## Colors and fonts

The kit has its own colors and fonts, for both themes. To use yours, set these on `.sg-theme`:

```css
.sg-theme {
  --sg-accent: var(--link);
  --sg-font: Georgia, serif;
}
```

That class is on the app and on every panel, so each one uses its own theme's values. Set them outside
any `@layer`. The defaults win over a rule in a layer.

| Token               | What it's for                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `--sg-page`         | The background of the page and the panels.                                                   |
| `--sg-text`         | Text. Lines and tints are made from it too.                                                  |
| `--sg-muted`        | Quieter text, such as the subtitle.                                                          |
| `--sg-heading`      | Headings.                                                                                    |
| `--sg-accent`       | What you click, and focus rings.                                                             |
| `--sg-on-accent`    | Text on the accent color.                                                                    |
| `--sg-mark`         | The section being read, its group, the banners, passing badges and found words.              |
| `--sg-fail`         | Failing badges.                                                                              |
| `--sg-font`         | The kit's own text.                                                                          |
| `--sg-font-heading` | Headings, the groups in the sidebar and the toolbar's buttons. `--sg-font` by default.       |
| `--sg-font-code`    | Badges, hex values and panel labels.                                                         |
| `--sg-band`         | The background of a group's banner. It fades out to the end by default.                      |
| `--sg-band-text`    | The title on it.                                                                             |
| `--sg-band-edge`    | The line under it, as a gradient.                                                            |
| `--sg-band-handle`  | `block` draws a small square on that line, like a node in a diagram. It's `none` by default. |
| `--sg-tray`         | The case of a [`Palette`](components.md#palette) with the `tray` look.                       |
| `--sg-tray-text`    | The names on it.                                                                             |
| `--sg-tray-rim`     | The metal around it and around each pan.                                                     |

The default colors pass WCAG AA. Check your own, because the kit doesn't.

## Your CSS and the kit's

Styles for bare elements, such as `button`, `nav a:hover` or `*`, don't change the kit's own parts.
Your examples, and whatever you put in a slot, keep them. Text in both takes its font from your
`<body>`, but not its color. The background and the text color behind them are the kit's, in panels,
slots and `plain` stories. A color that you set on an element itself still applies.

The app fills the window. So on this page the kit resets the size, spacing, border, position and layout
of `<html>`, `<body>` and every other box around the app, and hides their `::before` and `::after`.

Class names that start with `sg-` are the kit's. Use them only to reach what you put inside, such as
`.sg-links a`.
