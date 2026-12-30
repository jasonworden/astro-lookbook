# On a Starlight site

Part of the [astro-lookbooklet docs](../README.md#docs).

Starlight sets its colors on `:root` for the page's one theme, and loads its styles on its own pages
only. Add the plugin, last in Starlight's list:

```js
// astro.config.mjs
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightLookbooklet from "astro-lookbooklet/starlight";

export default defineConfig({
  integrations: [
    starlight({
      title: "Docs",
      customCss: ["./src/styles/site.css"],
      plugins: [starlightLookbooklet()],
    }),
  ],
});
```

Then put `StarlightHead` in the page's `<head>`:

```astro
---
import { Group, Story, StyleGuide } from "astro-lookbooklet";
import { StarlightHead } from "astro-lookbooklet/starlight/components";
---

<head>
  <title>Style guide</title>
  <StarlightHead />
</head>
```

- It loads Starlight's styles and your `customCss`, and picks the reader's theme as Starlight does.
- It reads the custom properties that those set on `:root` and `:root[data-theme="light"]` when the
  site is built, and repeats them on each panel. A color that you add there needs nothing here.
- Starlight's notes and code blocks look in each panel as they do on a page of its theme.
- The kit takes Starlight's colors and fonts. Your own `.sg-theme` rule still wins.

What it doesn't reach:

- A rule such as `:root[data-theme="light"] .card` doesn't apply in a panel. Make the color a custom
  property on `:root`.
- It reads `customCss` as written, so custom properties behind an `@import`, or in Sass, aren't seen.
- A component that reads `Astro.locals.starlightRoute`, such as Starlight's header, can't be an example.
- It finds Starlight's stylesheets beside the one that its package exports, and the colors of code blocks
  beside Expressive Code's components. A release of either can move them, and the build then stops with an
  error.
