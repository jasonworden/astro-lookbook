<img src="https://raw.githubusercontent.com/jasonworden/lookbooklet/main/logo/mark.svg" alt="" width="64" height="64">

# astro-lookbooklet

Components that draw a style guide page for an Astro site. You write the page, with your site's real
components in it. The kit draws everything around them:

- a sidebar, made from the page, that marks the section being read, and a button to hide it;
- each example twice, in your light theme and your dark theme;
- a control to show the light examples, the dark ones or both;
- a search, opened with ⌘K or Ctrl+K, that finds a section by its name or by what's in it;
- contrast ratios, measured in the browser from your colors, and color values to copy;
- a button that goes back to the top.

It needs Astro 7, and nothing else. There's no integration to add and no settings file. A
[Starlight](https://starlight.astro.build) site adds [one plugin](#on-a-starlight-site).

```bash
npm install astro-lookbooklet
```

See one on [mermaidlint.com](https://mermaidlint.com/style-guide/), a Starlight site, and on
[jasonworden.com](https://jasonworden.com/style-guide/).

Two demo sites sell sunscreen to vampires, who care more than most about light and dark.
[`examples/basic/`](https://github.com/jasonworden/lookbooklet/tree/main/examples/basic) is a small shop that uses all of the kit, and
[`examples/starlight/`](https://github.com/jasonworden/lookbooklet/tree/main/examples/starlight) is its manual, on Starlight.

## A complete page

Save this as `src/pages/style-guide.astro`, and open `/style-guide/`.

```astro
---
import { ContrastBadge, Group, HexValue, Story, StyleGuide, type Theme } from "astro-lookbooklet";
---

<!doctype html>
<html lang="en" data-theme="light">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width" />
    <title>Style guide</title>
  </head>
  <body>
    <StyleGuide title="Style guide" subtitle="example.com">
      <a slot="links" href="/">Home</a>
      <a slot="links" href="/about/">About</a>
      <Fragment slot="intro">
        <h1>Style guide</h1>
        <p>Every part of the site, in both themes.</p>
      </Fragment>

      <Group title="Foundations">
        <Story title="Link color">
          <p slot="note">For anything you can click.</p>
          <ContrastBadge fg="--link" />
          <HexValue token="--link" />
        </Story>
      </Group>

      <Group title="Components">
        <Story title="Button">
          <button class="button" type="button">Order</button>
        </Story>
        <Story title="Text field">
          {
            (theme: Theme) => (
              <>
                <label for={`name-${theme}`}>Name</label>
                <input id={`name-${theme}`} />
              </>
            )
          }
        </Story>
      </Group>

      <Group title="Guidelines">
        <Story title="Writing" plain>
          <p>Use short sentences.</p>
        </Story>
      </Group>
    </StyleGuide>
  </body>
</html>

<style is:global>
  [data-theme="light"] {
    --link: #0a55c4;
  }

  [data-theme="dark"] {
    --link: #86b4ff;
  }

  body {
    font-family: system-ui, sans-serif;
  }

  .button {
    border: 2px solid var(--link);
    background: none;
    color: var(--link);
  }
</style>
```

On a real site, import your stylesheet instead of writing the `<style>` block.

### Examples

An example is what you put inside a `Story`. Write it once, and it's drawn in both themes.

Most examples are plain markup or components. When an example needs to know its theme, write a function.
In the page above, "Text field" uses one so that its two copies don't share an id.

Add `widths` for an example that changes shape with its width, such as a table that stacks. Desktop and
Mobile buttons above it draw it at either width. It starts on Mobile.

- The example has to use container queries. The buttons change the room it has, not the window.
- Where a desktop's width doesn't fit, the example scrolls sideways in its panel.
- Without JavaScript the buttons are hidden, and the example is a phone's width.

Add `plain` for text that has no themes to compare, such as writing rules. It's drawn once, with no
panels.

## Keeping to the style guide

A style guide lays out your site's components, so that people and agents keep to the current design and
can change it more easily.

### Say when to use a component

Use each story's `note` slot to say when to use the component, and when not to:

```astro
<Story title="Button">
  <p slot="note">
    Use it for the main action on a page, such as "Order". To go to another page, use a link
    instead.
  </p>
  <button class="button" type="button">Order</button>
</Story>
```

### Tell your agents

Paste this into your project's `AGENTS.md`. If your files or addresses differ, change the two paths.

```md
## UI

- Style guide source: `src/pages/style-guide.astro`
- Style guide page: `/style-guide/`

Before you add UI, check the style guide, and reuse what's there. When you add or change a component,
update the style guide in the same change.
```

## Components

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

The toolbar has a control named "Examples". It picks which themes the examples show, and leaves the rest of
the page alone.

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

The style guide has no header or footer of your site's, so put a link home in `links`, and your theme
toggle in `actions`:

```astro
<StyleGuide title="Style guide">
  <a slot="links" href="/">Home</a>
  <ThemeToggle slot="actions" />
</StyleGuide>
```

Then the page has two theme controls. Put a word such as "Page" beside yours, to say what it changes.

Links put in `links` directly get the kit's font and colors. Any rule of yours for `a` wins over those. To
draw them your own way, wrap them in an element, and the kit leaves them alone.

#### The credit

The title and the subtitle open a small menu that says what this package is, with its version, its docs
and what's new. The footer ends with "Made with Astro Lookbooklet". Both take your colors and fonts. To
leave them out:

```astro
<StyleGuide title="Style guide" credit={false} />
```

With no menu to open, the title goes to the top.

#### Back to top

A round arrow comes into the corner once the page's title is out of view. At the end of the page it's
above the footer, so it covers nothing there. It takes your accent color. It needs JavaScript, and stays
hidden without it. To leave it out, or if you have your own:

```astro
<StyleGuide title="Style guide" backToTop={false} />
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
hidden.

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

The default slot is the example. The `note` slot is for text between the heading and the example.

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

`level` only changes the words. For large text or graphics, set `min={3}` too. The exception is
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

```astro
---
import { Palette, Story, type PaletteGroup } from "astro-lookbooklet";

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
---

<Story title="Colors" plain>
  <Palette groups={colors} />
</Story>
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

## Themes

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

## On a Starlight site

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
- The kit takes Starlight's colors and fonts. Your own `.sg-theme` rule still wins.

What it doesn't reach:

- A rule such as `:root[data-theme="light"] .card` doesn't apply in a panel. Make the color a custom
  property on `:root`.
- It reads `customCss` as written, so custom properties behind an `@import`, or in Sass, aren't seen.
- A component that reads `Astro.locals.starlightRoute`, such as Starlight's header, can't be an example.
- It finds Starlight's stylesheets beside the one that its package exports. A Starlight release can move
  them, and the build then stops with an error.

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

## Known limits

### Theme limits

- A site that only uses `prefers-color-scheme` shows the same theme in both panels.
- With Tailwind's `dark` class on `<html>`, `dark:` styles also apply inside the light panel.

### Example limits

- A function has to be the whole example. Put any markup around it inside the function.
- A function in a `plain` story isn't given a theme.
- Examples share the page with the kit. One with `position: fixed` isn't kept inside its panel.

### Title and id limits

- Two groups can't share a title. Two stories can, if you give one of them an `id`.
- Titles clash when they make the same id. "A & B" and "A B" both make `a-b`.
- Two stories can't share an id. `main` and `introduction` are taken by the kit.
- A title needs a letter or a number to make an id from. A story can set its `id` instead.
- Write a title with the characters themselves, such as `A & B`, not `A &amp; B`. Astro keeps an entity as it's written, and Vue, in vitepress-lookbooklet, decodes it.

The build stops with an error that names the title when one of these goes wrong.

### CSS limits

- Selectors with an id, and `!important`, still reach the kit's parts.
- Your `::first-line` styles still reach the kit's titles and labels. So do `::first-letter` styles on
  anything but `p` and `h2`.
- The kit's text also keeps a few styles that it takes from `<body>`, such as `direction`,
  `writing-mode`, `visibility` and `user-select`.
- The kit is sized in `rem`. If your site changes the root font size, the kit scales with it.
- If your `<body>` keeps line breaks, as `white-space: pre-line` does, a box around the `StyleGuide` can
  leave a gap above it.

### Not tested yet

- React, Vue and Svelte components in an example.
- Astro's `<ClientRouter />`.

## Browser support

The page is written for browsers that have
[Baseline 2026](https://web.dev/baseline) features, and lint checks that. An older browser may draw it
with parts missing. That goes for the style guide page only: the kit adds nothing to your other pages.

## Moving from astro-lookbook

Until 0.4.0, this package was called `astro-lookbook`. The components, their props and slots,
the `--sg-*` tokens and the `sg-` classes have the same names as before. To move a site:

1. Swap the packages:

   ```bash
   npm uninstall astro-lookbook
   ```

   ```bash
   npm install astro-lookbooklet
   ```

2. Change the name in your imports. On a Starlight site that includes `astro-lookbook/starlight` in
   `astro.config.mjs` and `astro-lookbook/starlight/components` in the page.

## Contributing

See [CONTRIBUTING.md](https://github.com/jasonworden/lookbooklet/blob/main/CONTRIBUTING.md). MIT license. The icons' licenses are in
[THIRD-PARTY-LICENSES](THIRD-PARTY-LICENSES).
