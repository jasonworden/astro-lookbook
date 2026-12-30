# Themes

Part of the [vitepress-lookbooklet docs](../README.md#docs).

The kit has to turn on one theme for part of a page. So it needs to know which attributes do that on
your site. It puts them on each panel.

By default it's VitePress's way: the class `dark` for the dark theme, and nothing for the light one. You
have nothing to set. If your site does it differently, say so:

```vue
<StyleGuide
  title="Style guide"
  :themes="{ light: { 'data-theme': 'light' }, dark: { 'data-theme': 'dark' } }"
/>
```

The sidebar and the toolbar follow the same attributes on `<html>`.

## A site with one theme

If your site is only light, or only dark, say which:

```vue
<StyleGuide title="Style guide" theme="dark" />
```

- Each example is drawn once, in a panel as wide as the page.
- The toolbar has no [Examples control](components.md#the-examples-control).
- `Palette` and `ColorTable` show the one theme, and don't mention another.
- An example that takes `theme` from its slot gets that theme. An example is on the page once, so its ids don't need the theme in them.
- The sidebar and the toolbar are in that theme too, whatever the reader's device is set to.

Your CSS needs no selector for the theme. Colors on `:root` are enough, and `themes` isn't used.

VitePress has a theme toggle and follows the reader's device, unless your config says otherwise. So set its
`appearance` as well, or its own colors can be in the other theme:

```ts
// .vitepress/config.ts
export default defineConfig({
  appearance: "force-dark", // Or `false`, for a site that's only light.
});
```

[`examples/vitepress-one-theme/`](../../../examples/vitepress-one-theme) is a site that's only dark.

## What the plugin does to your CSS

A site's CSS is mostly written for a whole page: light colors on `:root`, and dark ones under `.dark` on
`<html>`. A panel is only part of a page. So the plugin edits your CSS as VitePress builds it, after your
own PostCSS or Sass.

| In your CSS                                 | What the plugin does                                       |
| ------------------------------------------- | ---------------------------------------------------------- |
| Custom properties on `:root` or `html`      | Repeats them on each panel, so a light panel stays light.  |
| `.dark .x`, `html.dark .x`, `:root.dark .x` | Keeps it out of light panels, and applies it in dark ones. |
| `:root:not(.dark) .x`, `html:not(.dark) .x` | Keeps it out of dark panels, and applies it in light ones. |
| The same with `data-theme`                  | The same.                                                  |

- Nothing changes outside the panels. A selector keeps its specificity, and rules keep their order.
- It reaches Vue's `<style scoped>`, and Tailwind's `dark:` styles when they use the class `dark`.
- It adds a cascade layer named `lookbooklet`, which every other layer and every rule outside a layer
  beats.
- The rules that it adds go on every page, because VitePress has one CSS file. On a trial site with the
  default theme they were about 0.8 KB, gzipped.
- It warns about CSS with a mistake in it, and leaves that file as it is.
