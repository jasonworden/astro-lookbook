<img src="https://raw.githubusercontent.com/jasonworden/lookbooklet/main/logo/mark.svg" alt="" width="64" height="64">

# vitepress-lookbooklet

Style guides for VitePress sites. These components draw a style guide page for your site. You write the
page, with your site's real components in it. The kit draws everything around them:

- a sidebar, made from the page, that marks the section being read, and a button to hide it;
- each example twice, in your light theme and your dark theme;
- a control to show the light examples, the dark ones or both;
- a search, opened with ⌘K or Ctrl+K, that finds a section by its name or by what's in it;
- contrast ratios, measured in the browser from your colors, and color values to copy;
- a button that goes back to the top.

It needs VitePress 1.6, Vue 3.5.13 or later, and Node 22.12 or later. Setup is one plugin and one page.
It has the same features and the same look as
[astro-lookbooklet](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/README.md), for
Astro sites.

```bash
npm install vitepress-lookbooklet
```

[`examples/vitepress/`](https://github.com/jasonworden/lookbooklet/tree/main/examples/vitepress) is
a demo site that sells sunscreen to vampires, who care more than most about light and dark.

## Setup

A style guide takes three things:

1. **The plugin**, in your site's config. Every VitePress site needs it. It loads the kit's stylesheet on
   the style guide only, and it makes both of your themes work on one page. See [Themes](#themes).
   Without it, the build stops and says so.
2. **A page**, in Markdown, with `layout: false`. The style guide fills the window, so VitePress's own
   layout has to make way. `search: false` keeps the page out of VitePress's search.
3. **A `.vue` file** for the content, which the page imports.

Why a `.vue` file? In a Markdown file, a blank line inside a component starts a Markdown paragraph, which
breaks up your template. A `.vue` file has no such rule, and your editor checks it.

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

### Examples

An example is what you put inside a `Story`. Write it once, and it's drawn in both themes.

Most examples are plain markup or components. When an example needs to know its theme, take it from the
slot with `v-slot="{ theme }"`. It's `'light'` or `'dark'`. In the page above, "Text field" uses it so
that its two copies don't share an id. A story with a note as well takes it in
`<template #default="{ theme }">`.

Add `widths` for an example that changes shape with its width, such as a table that stacks. Desktop and
Mobile buttons above it draw it at either width. It starts on Mobile.

- The example has to use container queries. The buttons change the room it has, not the window.
- Where a desktop's width doesn't fit, the example scrolls sideways in its panel.
- Without JavaScript the buttons are hidden, and the example is a phone's width.

Add `plain` for text that has no themes to compare, such as writing rules. It's drawn once, with no
panels, and its slot gets no `theme`.

## Keeping to the style guide

A style guide lays out your site's components, so that people and agents keep to the current design and
can change it more easily.

### Say when to use a component

Use each story's `note` slot to say when to use the component, and when not to:

```vue
<Story title="Button">
  <template #note>
    <p>
      Use it for the main action on a page, such as "Order". To go to another page, use a link
      instead.
    </p>
  </template>
  <button class="button" type="button">Order</button>
</Story>
```

### Tell your agents

Paste this into your project's `AGENTS.md`. If your files or addresses differ, change the two paths.

```md
## UI

- Style guide source: `.vitepress/theme/StyleGuidePage.vue`
- Style guide page: `/style-guide`

Before you add UI, check the style guide, and reuse what's there. When you add or change a component,
update the style guide in the same change.
```

## Components

Import them from `vitepress-lookbooklet`, with the types `Theme` and `Themes`. In a template, a prop can
be written as `logo-href` or `logoHref`.

### `StyleGuide`

The whole app. It fills the window, so give it a page of its own, with one `StyleGuide` in it.

| Prop        | Type      | What it does                                                                       |
| ----------- | --------- | ---------------------------------------------------------------------------------- |
| `title`     | `string`  | The name at the top of the sidebar.                                                |
| `subtitle`  | `string`  | Optional. A small line under the title, such as your site's address.               |
| `logoHref`  | `string`  | Optional. Where the logo links, such as `/`. Without it, the logo goes to the top. |
| `themes`    | `Themes`  | Optional. How your site turns each theme on. See [Themes](#themes).                |
| `credit`    | `boolean` | Optional. `false` takes out the credit. See [The credit](#the-credit).             |
| `backToTop` | `boolean` | Optional. `false` takes out the [Back to top](#back-to-top) button.                |

| Slot      | What goes in it                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------- |
| (default) | The groups.                                                                                     |
| `logo`    | Your logo, beside the title. Make it about `2rem` tall.                                         |
| `actions` | Controls at the end of the sidebar, such as your theme toggle. See [The sidebar](#the-sidebar). |
| `links`   | A link back to your site, at the end of the sidebar. See [The sidebar](#the-sidebar).           |
| `intro`   | The top of the page. Include an `<h1>`. The sidebar lists it first, as "Introduction".          |
| `footer`  | The end of the content, under the last story, such as a copyright line.                         |

All the named slots are optional. With no `intro`, the kit adds an `<h1>` with the title for screen
readers.

#### The Examples control

The toolbar has a control named "Examples". It picks which themes the examples show, and leaves the rest
of the page alone.

- In a window at least `70rem` wide it's three buttons: Light, Dark and Both. It starts on Both.
- In a narrower one there's no room for both, so it's a switch between light and dark. A press anywhere
  on it changes the theme. It starts on the page's own theme.

It needs JavaScript. Without it, the control stays hidden and every example shows in both themes.

#### The sidebar

A button in the toolbar hides the sidebar, and the examples take its room. The search's button is in the
toolbar until you bring the sidebar back. It comes back on a reload too. In a window narrower than `60rem`
the sidebar is a drawer, with a menu button in the same place. The button needs JavaScript. Without it, the
sidebar stays.

The end of the sidebar is for two slots, on one line where they fit: `links` first, then `actions`.

The style guide has no header or footer of your site's, so put a link home in `links`:

```vue
<StyleGuide title="Style guide">
  <template #links><a href="/">Home</a></template>
</StyleGuide>
```

Links put in `links` directly get the kit's font and colors. Any rule of yours for `a` wins over those. To
draw them your own way, wrap them in an element, and the kit leaves them alone.

A link to another page changes page without a reload, as VitePress's links do. A link that you write in
a `.vue` file doesn't get your site's `base`. If your site has one, write
`:href="withBase('/shop')"`, with `withBase` from `vitepress`. The same goes for `logo-href`.

A link to a section of the style guide, such as `#button`, scrolls the content. It works from a note, the
intro or an example.

A page with `layout: false` has no theme toggle of VitePress's. To add one, put a button in `actions`
that sets `isDark`:

```vue
<script setup lang="ts">
import { useData } from "vitepress";
import { StyleGuide } from "vitepress-lookbooklet";
import { onMounted, ref } from "vue";

const { isDark } = useData();

// The page is built without knowing the reader's theme, and Vue has to find it as it was built.
const isMounted = ref(false);
onMounted(() => (isMounted.value = true));
</script>

<template>
  <StyleGuide title="Style guide">
    <template #actions>
      <button type="button" :aria-pressed="isMounted && isDark" @click="isDark = !isDark">
        Dark
      </button>
    </template>
  </StyleGuide>
</template>
```

Then the page has two theme controls. Put a word such as "Page" beside yours, to say what it changes.

#### The credit

The title and the subtitle open a small menu that says what this package is, with its version, its docs
and what's new. The footer ends with "Made with VitePress Lookbooklet". Both take your colors and fonts.
To leave them out:

```vue
<StyleGuide title="Style guide" :credit="false" />
```

With no menu to open, the title goes to the top.

#### Back to top

A round arrow comes into the corner once the page's title is out of view. At the end of the page it's
above the footer, so it covers nothing there. It takes your accent color. It needs JavaScript, and stays
hidden without it. To leave it out, or if you have your own:

```vue
<StyleGuide title="Style guide" :back-to-top="false" />
```

#### The search

⌘K or Ctrl+K opens it, and so does its button: at the top of the sidebar, or in the toolbar when the
sidebar is a drawer or hidden. On a phone with large text the button is in the drawer only.

- It lists every section, then narrows the list as you type. Every word you type has to match.
- It looks in titles, groups, notes and examples, so it finds a token by its name or its color value.
  Matching titles come first.
- It reads only the examples that show. With the light ones picked, it won't find a dark theme's color.
- It leaves ⌘K alone while another dialog is open.
- Esc, a click outside or its button closes it. Where there's a mouse and room, the button is at the end of
  the line of keys at the bottom. Otherwise it's an X at the top.

There's nothing to set up, and no index to build. It needs JavaScript. Without it, its buttons stay
hidden. It's the style guide's own search, and it has nothing to do with VitePress's.

### `Group`

A set of stories under one banner. Its only prop is `title`, which is also its name in the sidebar,
where it links to the first story. Every story goes in a group.

### `Story`

One section of the page.

| Prop     | Type      | What it does                                                                         |
| -------- | --------- | ------------------------------------------------------------------------------------ |
| `title`  | `string`  | The section's heading, and its entry in the sidebar.                                 |
| `id`     | `string`  | Optional. The section's address. "Text field" gets `text-field` if you leave it out. |
| `plain`  | `boolean` | Optional. Draws the content once, with no theme panels.                              |
| `widths` | `boolean` | Optional. Adds Desktop and Mobile buttons. See [Examples](#examples).                |

The default slot is the example. It gets `theme`, `'light'` or `'dark'`, unless the story is `plain`. The `note` slot is for text
between the heading and the example.

### `ContrastBadge`

The contrast ratio of two colors, and whether it passes. Hover, focus or tap it for an explanation.

| Prop    | Type     | What it does                                                                                                            |
| ------- | -------- | ----------------------------------------------------------------------------------------------------------------------- |
| `fg`    | `string` | The custom property that holds the text color, such as `--link`.                                                        |
| `bg`    | `string` | Optional. The custom property that holds the background. It's the panel's own if you leave it out.                      |
| `min`   | `number` | Optional. The ratio the pair needs. It's 4.5 if you leave it out.                                                       |
| `level` | `string` | Optional. What the pair is for: `AA` (any text), `AA large`, `Graphics` or `Decorative`. It's `AA` if you leave it out. |

The ratio needs JavaScript. Without it, a badge shows only "–". It works only inside a `StyleGuide`, as
`HexValue` does.

`level` only changes the words. For large text or graphics, set `:min="3"` too. The exception is
`Decorative`, which has no minimum: the badge shows the ratio with no pass or fail.

### `HexValue`

A color's value as hex. Click it to copy. Its only prop is `token`, the custom property that holds the
color. It needs JavaScript, and stays hidden without it, or outside a `StyleGuide`.

### `Palette`

A site's colors. First comes every color once, as touching blocks on each theme's page, a run for each
group. Then a table: each color has one row, with its name, where it's used and its custom property
once, and its light and dark values side by side. A group's title has the group's colors together on its
line. A value is the hex, then the color at work, and under each sample the contrast it was measured at:

- A color with `on` is a block of the color with that text on it. Under it, "As a fill" is the ratio of
  the two.
- A color with `level` is drawn on the page as what it's for (letters, big letters, an icon or a line).
  Under it is the ratio against the page: "As text", "As big text", "As an icon" or "As decoration".
- A color with both has both samples, joined like a group of buttons. One with neither is a bare block.
- A color with `as: "text"` has a bare block of the color joined to its letters, because thin letters
  show little of a color.

The letters are in `--sg-font`, or in `--sg-font-heading` for `AA large`. A ratio that passes is a quiet
number, and one that fails is a solid mark. Hover over a number, focus it or tap it for the same
explanation as a `ContrastBadge` gives. A line above the table says so.

```vue
<script setup lang="ts">
import { Palette, Story, type PaletteGroup } from "vitepress-lookbooklet";

const colors: PaletteGroup[] = [
  {
    title: "Brand",
    colors: [
      { name: "Pink", token: "--pink", on: "--on-pink", level: "AA", use: "Buttons and links." },
    ],
  },
  {
    title: "Text",
    colors: [
      { name: "Body", token: "--text", as: "text", level: "AA" },
      { name: "Icons", token: "--icon", as: "text", level: "Graphics" },
    ],
  },
  { title: "Surfaces", colors: [{ name: "Page", token: "--page" }] },
];
</script>

<template>
  <Story title="Colors" plain>
    <Palette :groups="colors" />
  </Story>
</template>
```

It draws both themes itself, so put it in a `plain` story. At widths where one panel fits, it shows the
theme that the reader picked. It lays itself out by its own width: where a name doesn't fit beside its
values, it goes over them.

| Prop     | Type             | What it does                                                                                  |
| -------- | ---------------- | --------------------------------------------------------------------------------------------- |
| `groups` | `PaletteGroup[]` | The colors, in groups. A group has `colors` and an optional `title`.                          |
| `label`  | `string`         | Optional. The table's name for a screen reader. It's "Colors" if you leave it out.            |
| `ground` | `string`         | Optional. The custom property of what every color here is drawn on, when that isn't the page. |

Each color has these:

| Field    | Type     | What it does                                                                                            |
| -------- | -------- | ------------------------------------------------------------------------------------------------------- |
| `name`   | `string` | What you call the color.                                                                                |
| `token`  | `string` | The custom property that holds it, such as `--pink`.                                                    |
| `as`     | `"text"` | Optional. For a color that's only ever text, an icon or a line. It gets no block of its own.            |
| `on`     | `string` | Optional. The custom property of the text that goes on this color.                                      |
| `level`  | `string` | Optional. What the color is drawn as: `AA` (any text), `AA large`, `Graphics` or `Decorative`.          |
| `min`    | `number` | Optional. The ratio it needs, when that isn't the level's own: 4.5 for `AA`, 3 for the next two.        |
| `ground` | `string` | Optional. The custom property of what this color is drawn on, when that isn't the page, such as a card. |
| `use`    | `string` | Optional. A sentence on where it's used, under its name.                                                |

The ratios and the hex values need JavaScript. Without it the samples still show. A `Palette` works only
inside a `StyleGuide`.

## Stories in your own components

A `Group` or a `Story` doesn't have to be written on the page. Put it in a component of your own, at any
depth, and it's in the sidebar, with JavaScript off too. A long style guide can be one component per
group.

When stories change on an open page, by a `v-if`, `<ClientOnly>` or an edit in `vitepress dev`, the
sidebar and the search follow. The reader keeps their place and their choice of examples.

A component that loads asynchronously is the exception. One with an `async setup`, or from
`defineAsyncComponent`, draws its stories too late for the sidebar, and the build stops with an error that
names the story.

## Themes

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

### What the plugin does to your CSS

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

The default colors pass WCAG AA. Check your own, because the kit doesn't.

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

VitePress's default theme sets the text size of `<html>` to `16px`, so a reader's own text size is
ignored. The kit is sized in `rem`, so it ignores it too. To use the reader's size on the style guide:

```css
html:has(.sg-app) {
  font-size: 100%;
}
```

Class names that start with `sg-` are the kit's. Use them only to reach what you put inside, such as
`.sg-links a`.

## Known limits

### Theme limits

- A site that only uses `prefers-color-scheme` shows the same theme in both panels.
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

### Example limits

- Examples share the page with the kit. One with `position: fixed` isn't kept inside its panel.
- Each example is drawn twice, so give its ids the theme, as "Text field" does above.

### Title and id limits

- Two groups can't share a title. Two stories can, if you give one of them an `id`.
- Titles clash when they make the same id. "A & B" and "A B" both make `a-b`.
- Two stories can't share an id. `main` and `introduction` are taken by the kit.
- A title needs a letter or a number to make an id from. A story can set its `id` instead.
- Write a title with the characters themselves, such as `A & B`, not `A &amp; B`. Vue decodes an entity, and Astro, in astro-lookbooklet, keeps it as it's written.

`vitepress build` stops with an error that names the title when one of these goes wrong. In
`vitepress dev`, the error is in the browser's console.

### CSS limits

- Selectors with an id, and `!important`, still reach the kit's parts.
- Your `::first-line` styles still reach the kit's titles and labels. So do `::first-letter` styles on
  anything but `p` and `h2`.
- The kit's text also keeps a few styles that it takes from `<body>`, such as `direction`,
  `writing-mode`, `visibility` and `user-select`.
- The kit is sized in `rem`. If your site changes the root font size, the kit scales with it.
- If your `<body>` keeps line breaks, as `white-space: pre-line` does, a box around the `StyleGuide` can
  leave a gap above it.

### VitePress limits

- VitePress 2 isn't supported.
- In MPA mode (`mpa: true`), VitePress leaves the scripts out. So there's no Examples control and no
  search, and badges show "–".
- A relative `base`, such as `./`, doesn't work. VitePress doesn't support one.
- Going Back to the first page that was opened can make VitePress draw it again. It ends in the right
  place.

### Not tested yet

- Firefox and Safari. The browser tests run in Chromium only.
- The oldest versions that it allows, Vue 3.5.13 and VitePress 1.6.0.

## Browser support

The page is written for browsers that have [Baseline 2026](https://web.dev/baseline) features, and lint
checks that. An older browser may draw it with parts missing. That goes for the style guide page only.

## Contributing

See [CONTRIBUTING.md](https://github.com/jasonworden/lookbooklet/blob/main/CONTRIBUTING.md). MIT
license. The icons' licenses are in [THIRD-PARTY-LICENSES](THIRD-PARTY-LICENSES).
