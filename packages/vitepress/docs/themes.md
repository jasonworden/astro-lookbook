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

## With a theme from npm

Import the theme and its CSS as its own docs say. The kit's plugin and `theme.css` go in as they do on any
site.

These are tested: Carbon, Catppuccin, Lando, Neptu Landing, onyx, Sugarat, Teek, VoidZero and YunLeFun. So
are Tailwind 3, Tailwind 4 and UnoCSS. Examples look in each panel as they do on a page of its theme, apart
from what a theme does outside them:

- **Text color.** Panels use `--vp-c-text-1`. If the text on your pages is another color, as with Neptu
  Landing and VoidZero, give the kit that one:

  ```css
  .sg-theme {
    --sg-text: var(--ln-c-text-1); /* Neptu Landing's. */
  }
  ```

- **What a script adds to the theme's own pages.** Teek draws the bar over a code block that way, so an
  example has VitePress's code block.
- **A font that changes with the theme.** Both panels have the page's. YunLeFun has other fallback fonts in
  the dark, for Chinese text.

A theme that isn't built on VitePress's default one may have no `--vp-c-*` colors, and `theme.css` is made
of those. Leave it out, and [set the kit's own tokens](styling.md). The theme also has to leave a page with
`layout: false` alone. vuejs.org's `@vue/theme` doesn't, so its header and sidebar stay around the style guide.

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
- It reaches Vue's `<style scoped>`, and the `dark:` styles of Tailwind and UnoCSS when they use the class
  `dark`.
- It adds a cascade layer named `lookbooklet`, which every other layer and every rule outside a layer
  beats.
- The rules that it adds go on every page, because VitePress has one CSS file. On a trial site with the
  default theme they were about 0.8 KB, gzipped.
- It warns about CSS with a mistake in it, and leaves that file as it is.
