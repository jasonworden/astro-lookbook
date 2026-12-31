# On a Starlight site

Part of the [astro-lookbooklet docs](../README.md#docs).

It needs Starlight 0.38 or later.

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

- It loads Starlight's styles and your `customCss`, and picks the reader's theme as your site does.
- It reads the custom properties that those set on `:root` and `:root[data-theme="light"]` when the
  site is built, and repeats them on each panel. A color that you add there needs nothing here.
- A rule for one theme, such as `[data-theme="light"] .card` or a Tailwind `dark:` class, goes by the
  panel it's in.
- Starlight's badges, notes and code blocks look in each panel as they do on a page of its theme.
- The kit takes Starlight's colors and fonts. Your own `.sg-theme` rule still wins.

## With a Starlight theme

Put the kit after the theme in `plugins`, so that it sees the theme's styles:

```js
plugins: [starlightThemeRapide(), starlightLookbooklet()],
```

These are tested on Starlight 0.43, and so is Starlight's Tailwind package: Black, Catppuccin, Celestia, Flexoki, Galaxy,
Lucode, Next.js, Nord, Nova, Rapide, Rosé Pine and Vintage.

What a theme does outside your examples isn't there:

- What it adds to Starlight's `<head>`. Black loads its fonts there, so add them to your page's `<head>`:
  `<Font cssVariable="--font-geist" />` and `<Font cssVariable="--font-geist-mono" />`, from `astro:assets`.
- What it sets on the frame around a page's text. Flexoki makes the text larger there, and Lucode a
  little paler.

## What it doesn't reach

- A component that reads `Astro.locals.starlightRoute`, such as Starlight's header, can't be an example.
- It finds Starlight's stylesheets and its badge beside the one that its package exports, and the colors
  of code blocks beside Expressive Code's components. A release of either can move them, and the build
  then stops with an error.
