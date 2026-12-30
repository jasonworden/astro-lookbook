<img src="https://raw.githubusercontent.com/jasonworden/lookbooklet/main/logo/mark.svg" alt="" width="64" height="64">

# vitepress-lookbooklet

A style guide page for your VitePress site, drawn from your site's real components. You write each
example once, and the kit draws it twice: in your light theme and in your dark theme.

- A sidebar and a search (⌘K or Ctrl+K), both made from the page.
- A control to show the light examples, the dark ones or both.
- One panel for each example, and no control, on a site with one theme.
- Contrast ratios, measured in the browser from your colors, and color values to copy.

It has the same features and the same look as
[astro-lookbooklet](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/README.md), for Astro sites.

The docs, with a search and live demos, are at
[lookbooklet.jasonworden.com](https://lookbooklet.jasonworden.com/docs/vitepress/).

## Install

The quick way is one command, run in your site's folder. It installs the package and writes the page
below:

```bash
npx lookbooklet init
```

See [what it does](https://github.com/jasonworden/lookbooklet/blob/main/packages/lookbooklet/README.md). Or do it by hand:

```bash
npm install vitepress-lookbooklet
```

It needs VitePress 1.6, Vue 3.5.13 or later, and Node 22.12 or later. It also runs on the alpha of
VitePress 2, from 2.0.0-alpha.21. [Known limits](https://github.com/jasonworden/lookbooklet/blob/main/packages/vitepress/docs/limits.md#vitepress-limits)
says what to expect of that.

A style guide takes three things:

1. **The plugin**, in your site's config. It loads the kit's stylesheet on the style guide only, and
   makes both of your themes work on one page. Without it, the build stops and says so.
2. **A page**, in Markdown, with `layout: false`, because the style guide fills the window.
3. **A `.vue` file** for the content, which the page imports. In a Markdown file, a blank line inside a
   component would start a paragraph and break up your template.

## A complete page

The plugin's import needs an ES module, as VitePress does. So name your config `config.mts`, or put
`"type": "module"` in your `package.json`.

Save this as `.vitepress/config.mts`, or add the `vite` line to the config that you have:

```ts
import { defineConfig } from "vitepress";
import lookbooklet from "vitepress-lookbooklet/plugin";

export default defineConfig({
  vite: { plugins: [lookbooklet()] },
});
```

Save this as `.vitepress/theme/index.ts`, unless your site has a theme file already. VitePress takes a
`theme` folder to be your site's theme, and can't build without this file in it:

```ts
import DefaultTheme from "vitepress/theme";

export default DefaultTheme;
```

Save this as `style-guide.md`, beside your home page:

```md
---
title: Style guide
layout: false
search: false
---

<script setup>
import StyleGuidePage from './.vitepress/theme/StyleGuidePage.vue';
</script>

<StyleGuidePage />
```

If your config sets `srcDir`, such as `'docs'`, save the page there, and import
`'../.vitepress/theme/StyleGuidePage.vue'`.

Save this as `.vitepress/theme/StyleGuidePage.vue`, and open `/style-guide`:

```vue
<script setup lang="ts">
import { ContrastBadge, Group, HexValue, Story, StyleGuide } from "vitepress-lookbooklet";
</script>

<template>
  <StyleGuide title="Style guide" subtitle="example.com">
    <template #links>
      <a href="/">Home</a>
      <a href="/about">About</a>
    </template>
    <template #intro>
      <h1>Style guide</h1>
      <p>Every part of the site, in both themes.</p>
    </template>

    <Group title="Foundations">
      <Story title="Link color">
        <template #note><p>For anything you can click.</p></template>
        <ContrastBadge fg="--link" />
        <HexValue token="--link" />
      </Story>
    </Group>

    <Group title="Components">
      <Story title="Button">
        <button class="button" type="button">Order</button>
      </Story>
      <Story v-slot="{ theme }" title="Text field">
        <label :for="`name-${theme}`">Name</label>
        <input :id="`name-${theme}`" />
      </Story>
    </Group>

    <Group title="Guidelines">
      <Story title="Writing" plain>
        <p>Use short sentences.</p>
      </Story>
    </Group>
  </StyleGuide>
</template>

<style>
:root {
  --link: #0a55c4;
}

.dark {
  --link: #86b4ff;
}

.button {
  border: 2px solid var(--link);
  background: none;
  color: var(--link);
}
</style>
```

On a real site, put the styles in your theme's stylesheet instead of writing the `<style>` block.
VitePress loads a `<style>` block's rules on every page.

## The basics

- A `Group` is a set of stories under one banner. Every `Story` goes in a group.
- What you put in a `Story` is its example. When it needs to know its theme, as "Text field" does
  above, take it from the slot with `v-slot="{ theme }"`.
- A story's `note` slot is the place to say when to use a component, and when not to.
- `plain` draws a story once, with no theme panels. Use it for text, such as writing rules.
- `widths` adds Desktop and Mobile buttons, for an example that changes shape with its width.
- By default the dark theme is the class `dark`, as on any VitePress site. If your site does it
  differently, see [Themes](https://github.com/jasonworden/lookbooklet/blob/main/packages/vitepress/docs/themes.md).
- If your site has only one theme, set `theme="light"` or `theme="dark"` on the `StyleGuide`. See
  [A site with one theme](https://github.com/jasonworden/lookbooklet/blob/main/packages/vitepress/docs/themes.md#a-site-with-one-theme).

## Docs

| Guide                                                                                                            | What's in it                                                                                   |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [Components](https://github.com/jasonworden/lookbooklet/blob/main/packages/vitepress/docs/components.md)         | Every component, prop and slot. Examples, the sidebar, the search, `Palette` and `ColorTable`. |
| [Themes](https://github.com/jasonworden/lookbooklet/blob/main/packages/vitepress/docs/themes.md)                 | How the kit turns on one theme for part of a page, and what the plugin does to your CSS.       |
| [Colors, fonts and CSS](https://github.com/jasonworden/lookbooklet/blob/main/packages/vitepress/docs/styling.md) | The `--sg-*` tokens, VitePress's own colors, and how your CSS and the kit's meet.              |
| [Known limits](https://github.com/jasonworden/lookbooklet/blob/main/packages/vitepress/docs/limits.md)           | What doesn't work, what isn't tested yet, and browser support.                                 |

[`examples/vitepress/`](https://github.com/jasonworden/lookbooklet/tree/main/examples/vitepress) is a demo site that sells sunscreen to
vampires, who care more than most about light and dark.
[`examples/vitepress-one-theme/`](https://github.com/jasonworden/lookbooklet/tree/main/examples/vitepress-one-theme) is for a star party, and is only dark.

## Tell your agents

A style guide helps people and agents keep to the current design.
Paste this into your project's `AGENTS.md`. If your files or addresses differ, change the two paths.

```md
## UI

- Style guide source: `.vitepress/theme/StyleGuidePage.vue`
- Style guide page: `/style-guide`

Before you add UI, check the style guide, and reuse what's there. When you add or change a component,
update the style guide in the same change.
```

## Contributing

See [CONTRIBUTING.md](https://github.com/jasonworden/lookbooklet/blob/main/CONTRIBUTING.md). MIT license. The icons' licenses are in
[THIRD-PARTY-LICENSES](THIRD-PARTY-LICENSES).
