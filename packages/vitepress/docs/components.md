# Components

Part of the [vitepress-lookbooklet docs](../README.md#docs).

Import the components from `vitepress-lookbooklet`, with the types `Theme` and `Themes`. In a template, a prop can
be written as `logo-href` or `logoHref`.

## `StyleGuide`

The whole app. It fills the window, so give it a page of its own, with one `StyleGuide` in it.

| Prop        | Type      | What it does                                                                                                              |
| ----------- | --------- | ------------------------------------------------------------------------------------------------------------------------- |
| `title`     | `string`  | The name at the top of the sidebar.                                                                                       |
| `subtitle`  | `string`  | Optional. A small line under the title, such as your site's address.                                                      |
| `logoHref`  | `string`  | Optional. Where the logo links, such as `/`. Without it, the logo goes to the top.                                        |
| `themes`    | `Themes`  | Optional. How your site turns each theme on. See [Themes](themes.md).                                                     |
| `theme`     | `Theme`   | Optional. `light` or `dark`, for a site with only that one. See [A site with one theme](themes.md#a-site-with-one-theme). |
| `credit`    | `boolean` | Optional. `false` takes out the credit. See [The credit](#the-credit).                                                    |
| `backToTop` | `boolean` | Optional. `false` takes out the [Back to top](#back-to-top) button.                                                       |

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

### The Examples control

The toolbar has a control named "Examples". It picks which themes the examples show, and leaves the rest
of the page alone.

- In a window at least `70rem` wide it's three buttons: Light, Dark and Both. It starts on Both.
- In a narrower one there's no room for both, so it's a switch between light and dark. A press anywhere
  on it changes the theme. It starts on the page's own theme.

It needs JavaScript. Without it, the control stays hidden and every example shows in both themes.
On a [site with one theme](themes.md#a-site-with-one-theme) there's no control.

### The sidebar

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

### The credit

The title and the subtitle open a small menu with lookbooklet's logo, and the package's name and version.
Its links are to how to add the kit to a site, more style guides made with it, and what's new. The footer
ends with "Made with VitePress Lookbooklet" and a small logo in the color of its text. Both take your colors and
fonts, except for the yellow and purple of the menu's logo. To leave them out:

```vue
<StyleGuide title="Style guide" :credit="false" />
```

With no menu to open, the title goes to the top.

### Back to top

A round arrow comes into the corner once the page's title is out of view. At the end of the page it's
above the footer, so it covers nothing there. It takes your accent color. It needs JavaScript, and stays
hidden without it. To leave it out, or if you have your own:

```vue
<StyleGuide title="Style guide" :back-to-top="false" />
```

### The search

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

## `Group`

A set of stories under one banner. Its only prop is `title`, which is also its name in the sidebar,
where it links to the first story. Every story goes in a group.

## `Story`

One section of the page.

| Prop     | Type      | What it does                                                                         |
| -------- | --------- | ------------------------------------------------------------------------------------ |
| `title`  | `string`  | The section's heading, and its entry in the sidebar.                                 |
| `id`     | `string`  | Optional. The section's address. "Text field" gets `text-field` if you leave it out. |
| `plain`  | `boolean` | Optional. Draws the content once, with no theme panels.                              |
| `widths` | `boolean` | Optional. Adds Desktop and Mobile buttons. See [Examples](#examples).                |

The default slot is the example. It gets `theme`, `'light'` or `'dark'`, unless the story is `plain`. The `note` slot is for text
between the heading and the example.

## Examples

An example is what you put inside a `Story`. Write it once, and it's drawn in both themes, or once on a
[site with one theme](themes.md#a-site-with-one-theme).

Most examples are plain markup or components. When an example needs to know its theme, take it from the
slot with `v-slot="{ theme }"`. It's `'light'` or `'dark'`. In [the README's page](../README.md#a-complete-page), "Text field" uses it so
that its two copies don't share an id. A story with a note as well takes it in
`<template #default="{ theme }">`.

Add `widths` for an example that changes shape with its width, such as a table that stacks. Desktop and
Mobile buttons above it draw it at either width. It starts on Mobile.

- The example has to use container queries. The buttons change the room it has, not the window.
- Where a desktop's width doesn't fit, the example scrolls sideways in its panel.
- Without JavaScript the buttons are hidden, and the example is a phone's width.

Add `plain` for text that has no themes to compare, such as writing rules. It's drawn once, with no
panels, and its slot gets no `theme`.

## Say when to use a component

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

## `ContrastBadge`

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

## `HexValue`

A color's value as hex. Click it to copy. Its only prop is `token`, the custom property that holds the
color. It needs JavaScript, and stays hidden without it, or outside a `StyleGuide`.

## `Palette`

Up to 0.10, a `Palette` was the table that is now [`ColorTable`](#colortable). When you update, add a
`ColorTable` with the same props to keep it, and take `label` and `ground` off the `Palette`.

A site's colors at a glance: every color once, on each theme's page, with its name and its hex value. It
measures nothing. For the contrast and where each color is used, give the same groups to a
[`ColorTable`](#colortable), in a story of its own so that the sidebar lists both:

```vue
<script setup lang="ts">
import { ColorTable, Palette, Story } from "vitepress-lookbooklet";
import { colors } from "./colors";
</script>

<template>
  <Story title="Palette" plain>
    <Palette :groups="colors" />
  </Story>
  <Story title="Color tokens" plain>
    <ColorTable :groups="colors" />
  </Story>
</template>
```

It draws your site's themes itself, so put it in a `plain` story. At widths where one panel fits, it shows the
theme that the reader picked. It works only inside a `StyleGuide`.

| Prop     | Type             | What it does                                                                              |
| -------- | ---------------- | ----------------------------------------------------------------------------------------- |
| `groups` | `PaletteGroup[]` | The colors, in groups, as [`ColorTable`](#colortable) describes.                          |
| `look`   | `string`         | Optional. One of the four below. It's `chips` if you leave it out.                        |
| `hex`    | `boolean`        | Optional. Whether each color has its value on it. It does unless you pass `:hex="false"`. |

The looks:

- `chips`: paint chips, each lapping the one before. It suits any set of colors.
- `cover`: the first group is big, and the rest are a numbered index under it. Use it when the first group
  is the one that matters, such as the brand's colors.
- `ladders`: bands with their names on them, and the first group as tall as the others together.
- `tray`: pans of pressed powder in a case, which is light in the light theme and dark in the dark one. To
  make it your own, set [`--sg-tray`](styling.md#colors-and-fonts) and the two tokens after it.

A value is a faint shade of its color, so that the colors come first, and screen readers skip it. The
`ColorTable` has the same value as plain text. It needs JavaScript, and stays hidden without it.

## `ColorTable`

A site's colors, measured. Each color has one row, with its name, where it's used and its custom property
once, and its light and dark values side by side. On a wide screen, a group's title has the group's
colors together on its line. A value is the hex, then the color at work, and under each sample the
contrast it was measured at:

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
import { ColorTable, Story, type PaletteGroup } from "vitepress-lookbooklet";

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
  <Story title="Color tokens" plain>
    <ColorTable :groups="colors" />
  </Story>
</template>
```

It draws your site's themes itself, so put it in a `plain` story. At widths where one panel fits, it shows the
theme that the reader picked. It lays itself out by its own width: where a name doesn't fit beside its
values, it goes over them.

Some parts look the same in both themes, such as a footer that's always dark. Give their table a `theme`,
so that it lists each value once and not in two matching columns. It stays in view whichever theme the
reader picked.

| Prop     | Type             | What it does                                                                                                                                                                         |
| -------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `groups` | `PaletteGroup[]` | The colors, in groups. A group has `colors` and an optional `title`.                                                                                                                 |
| `label`  | `string`         | Optional. The table's name for a screen reader. It's "Color tokens" if you leave it out.                                                                                             |
| `ground` | `string`         | Optional. The custom property of what every color here is drawn on, when that isn't the page.                                                                                        |
| `theme`  | `string`         | Optional. For colors that are the same in both themes: `light` or `dark`, whichever they should be drawn in. The table then has one column. A site with one theme has no use for it. |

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

The ratios and the hex values need JavaScript. Without it the samples still show. A `ColorTable` works
only inside a `StyleGuide`.

## Stories in your own components

A `Group` or a `Story` doesn't have to be written on the page. Put it in a component of your own, at any
depth, and it's in the sidebar, with JavaScript off too. A long style guide can be one component per
group.

When stories change on an open page, by a `v-if`, `<ClientOnly>` or an edit in `vitepress dev`, the
sidebar and the search follow. The reader keeps their place and their choice of examples.

A component that loads asynchronously is the exception. One with an `async setup`, or from
`defineAsyncComponent`, draws its stories too late for the sidebar, and the build stops with an error that
names the story.
