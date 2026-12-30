# Themes

Part of the [astro-lookbooklet docs](../README.md#docs).

The kit has to turn on one theme for part of a page. So it needs to know which attributes do that on
your site. It puts them on each panel.

By default they are `data-theme="light"` and `data-theme="dark"`. If your site uses classes, say so:

```astro
<StyleGuide title="Style guide" themes={{ light: { class: "light" }, dark: { class: "dark" } }} />
```

Give both themes a selector that works on any element:

```css
/* The light panel stays light on a dark page. */
:root,
[data-theme="light"] {
  --link: #0a55c4;
}

[data-theme="dark"] {
  --link: #86b4ff;
}
```

With `:root` alone for the light theme, a dark page would make both panels dark.

Colors written with `light-dark()` also work. The kit sets `color-scheme` on each panel.

The sidebar and the toolbar follow the same attributes on `<html>`. If it has neither theme's, they
follow the page's `color-scheme`, which is light unless you set it.

## A site with one theme

If your site is only light, or only dark, say which:

```astro
<StyleGuide title="Style guide" theme="dark" />
```

- Each example is drawn once, in a panel as wide as the page.
- The toolbar has no [Examples control](components.md#the-examples-control).
- `Palette` and `ColorTable` show the one theme, and don't mention another.
- A function gets that theme. An example is on the page once, so its ids don't need the theme in them.
- The sidebar and the toolbar are in that theme too, whatever the reader's device is set to.

Your CSS needs no selector for the theme. Colors on `:root` are enough, and `themes` isn't used.

[`examples/one-theme/`](../../../examples/one-theme) is a site that's only dark.
