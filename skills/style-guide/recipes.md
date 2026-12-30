# Recipes for a real site

What an existing site usually needs so that its parts draw correctly in a lookbooklet page. The samples are
Astro. For VitePress, its [themes guide](https://github.com/jasonworden/lookbooklet/blob/main/packages/vitepress/docs/themes.md)
says what the plugin already does for you, and slots are `<template #note>`.

## Both panels show the same theme

A theme has to work on any element, not only on `<html>`. On an Astro site, change the selectors that set
the tokens, and nothing else. For a theme that's a package, do what the next section says instead:

```css
/* Before */
:root {
  --text: #222;
}
:root.dark {
  --text: #eee;
}

/* After */
:root,
.light {
  --text: #222;
}
.dark {
  --text: #eee;
}
```

Then tell the kit: `themes={{ light: { class: "light" }, dark: { class: "dark" } }}`. A site that uses
`data-theme` needs no `themes`.

- `.dark` is less specific than `:root.dark`. Keep it after the light rule, and check that no other `:root`
  rule sets the same tokens later.
- **Starlight and VitePress:** don't do this. Their plugin does it.
- **`light-dark()`:** works as it is.
- **Only `prefers-color-scheme`:** the kit can't turn that on for a panel. Add the two selectors beside the
  media query, so that visitors see no change, and give the light tokens to `.light` as well:

  ```css
  :root,
  [data-theme="light"] {
    --text: #222;
  }
  [data-theme="dark"] {
    --text: #eee;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme]) {
      --text: #eee;
    }
  }
  ```

- **Tailwind's `dark:` styles:** with the `dark` class on `<html>`, they apply in the light panel too. Keep
  the guide's own `<html>` light.

## A theme that's a package

Don't change the selectors in a stylesheet that you publish. `.dark` in place of `:root.dark` changes which
color wins on the sites of people who set their own, and nothing on the demo shows it. Make the panels'
rules in the guide, from the theme's own file, so that they can't go stale:

```astro
---
import "astro-moss/styles.css";
import themeCss from "astro-moss/styles.css?raw";

// Its `:root` and `:root.dark` rules, for the panels. The package's selectors stay as they are.
const panelCss = (themeCss.match(/:root[^{]*\{[^}]*\}/g) ?? [])
  .join("\n")
  .replaceAll(":root.dark", ".dark")
  .replaceAll(":root", ".light");
---

<StyleGuide title="Style guide" themes={{ light: { class: "light" }, dark: { class: "dark" } }}>
  …
</StyleGuide>

<style is:global set:html={panelCss}></style>
```

Change the two replacements to match the theme's own selectors, and look at both panels on a light page
and on a dark one. A component with a dark rule of its own, such as `:root.dark .card`, needs the same.

## The site has one theme

Don't invent a dark theme. Tell the kit which one the site has, and everything is drawn once, in that theme:

```astro
<StyleGuide title="Style guide" theme="light" />
```

The site's CSS needs no theme selectors for this. On VitePress, set `appearance` in the config too, if the site
doesn't: `false` for light, `"force-dark"` for dark.

Say in the intro that the site has one theme, and put "Should there be a dark theme?" under "To decide".

**The installed kit is 0.12.0 or older:** it has no `theme` on `StyleGuide`, and ignores it. Install a newer
version if npm has one. If not, make every story `plain`, leave out `Palette`, and give `ColorTable`
`theme="light"`, which then heads its column "light and dark". Hide the control that has nothing to do:

```css
/* The site has one theme. With lookbooklet after 0.12.0, use `theme` on StyleGuide in place of this. */
.sg-samples {
  display: none !important;
}
```

## The kit's page in the site's look

```css
.sg-theme {
  --sg-page: var(--bg);
  --sg-text: var(--text);
  --sg-heading: var(--text);
  --sg-accent: var(--brand);
  --sg-on-accent: var(--on-brand);
  --sg-mark: var(--brand);
  --sg-font: Georgia, serif;
}
```

Keep it outside any `@layer`. If one of the site's colors fails contrast, don't use it for the guide's own
text: leave that `--sg-*` at its default.

## A color with no token

`ContrastBadge` and `ColorTable` read custom properties only. To measure a color that's typed into a rule,
name it in the guide's own style, with a comment that says where it's from. The site doesn't change:

```css
.sg-theme {
  /* .btn:hover in src/styles/global.css. */
  --guide-button-hover: #274d30;
}
```

A color that a filter makes, such as `brightness(1.1)` on hover, can follow the token that it starts from:

```css
.sg-theme {
  --guide-button-hover: rgb(from var(--brand) calc(r * 1.1) calc(g * 1.1) calc(b * 1.1));
}
```

One token with two jobs, such as a line that's decoration on a card and the only edge of a field, gets a row
for each, because the ratio that it needs differs.

## Inputs and plain buttons look different in the dark panel

The kit sets `color-scheme` on each panel. If the site never sets it, its native controls stay light on a
dark page, but not in the panel. Draw what the site really does:

```css
.sg-sample :is(button, input, select, textarea):not([class^="sg-"]) {
  color-scheme: normal;
}
```

Set it on the controls only. The kit's own colors use `light-dark()`, so on a whole example it would give the
kit's labels their light color on the dark panel.

Put "No `color-scheme`, so native controls stay light in the dark theme" in Known gaps.

## Hover and focus

A picture of a state needs a class, because the reader's mouse is in one place. Don't add classes to the
site's CSS for this. Repeat the declaration in the guide's own `<style is:global>`, with a comment that names
its source, and label each sample:

```astro
<div class="guide-states">
  <div><Button>See the menu</Button><small>Resting</small></div>
  <div class="guide-hover"><Button>See the menu</Button><small>Hover</small></div>
  <div class="guide-focus"><Button>See the menu</Button><small>Focus</small></div>
</div>

<style is:global>
  /* As .btn:hover in src/styles/global.css. */
  .guide-hover .btn {
    filter: brightness(1.1);
  }
  /* The site has no focus style, so this is the browser's. */
  .guide-focus .btn {
    outline: auto;
    outline: auto 1px -webkit-focus-ring-color;
  }
</style>
```

`outline: auto` alone can take the text's color, which may not show around a button. The second line has the
browser's own color, in the browsers that name it.

If the site removes the outline and puts nothing in its place, draw it with none, label it "Focus: nothing
shows", and put it near the top of the gaps to fix.

## A header, dialog or toast with `position: fixed`

It would cover the guide. Contain it, and give it room:

```astro
<div class="guide-frame" inert><Header /></div>

<style is:global>
  .guide-frame {
    contain: layout;
    height: 4rem;
  }
</style>
```

`inert` is for a part whose script expects one copy of itself, such as `getElementById("theme-toggle")`.
Every example is drawn twice on a site with two themes. Say in the note that it's a picture.

## A page layout

A layout that has `<html>` in it can't go in a story. Show a real page in a frame, in a `plain` story:

```astro
<iframe src="/" title="The home page" loading="lazy" inert></iframe>
```

It follows the site's own theme, not the panel's.

## Repeated ids

With two themes, each example is in the page twice, so a field's `id` has to have its theme in it:

```astro
{
  (theme: Theme) => (
    <>
      <label for={`email-${theme}`}>Email</label>
      <input id={`email-${theme}`} />
    </>
  )
}
```

The function has to be the whole example. If a component has its `id` built in and takes no prop for it, draw
it and list it in Known gaps.

## Something that's only styled inside one page

A scoped `<style>` in a page can't be imported. If it's Current, move its rule to the shared stylesheet, or
its markup and style into a component, unchanged, and use that in both places. That moves code, and leaves the design as it is. Then compare the page with
its screenshot. If it's Off-path, leave it where it is and list it.

## Content from WordPress, another CMS or Markdown

The page's HTML comes from outside, so its style is a set of rules for bare elements, often under a class
such as `.prose` or `.entry-content`. Draw one story, "Article content", inside that same class, with
everything that an editor can add: headings, a list, a table, a quote, an image with a caption, code, a
button and an embed.

Write the sample HTML in the guide. Don't fetch it, so that the guide builds without the CMS and doesn't
change when a post does. Copy the shape of real output, with its classes, such as WordPress's `wp-block-*`.
A block that the site has no style for is a gap. Look at a few real posts too. If you can't reach the CMS, say
so in your report.

Include a wide image, because WordPress's are often 1024 pixels wide. If it's wider than its column on the
site, that's a gap. Draw it in a box with `overflow-x: auto`, so that it doesn't push the guide sideways.

Check two things that WordPress sites often get wrong: a post's `title.rendered` has entities such as
`&#8217;` in it, which show as code in `<title>`, and its REST API sends ten posts unless you ask for more.

A component that fetches its own data: if it takes the data as a prop, pass a fixed sample. If it doesn't,
import it as it is when the site's build already needs that same fetch, and say in the note that the words are
live. Don't rewrite it for the guide.

## The order of stylesheets

Import the site's stylesheet in the same place as its layout does, before the components. In another order, a
component's style can win on the guide and lose on the site.

## The old address

In Astro, for a site that kept its guide at `/styleguide`:

```js
// astro.config.mjs
export default defineConfig({
  redirects: { "/styleguide": "/style-guide/" },
});
```

Reuse the old address if you can: then you need none of this. Otherwise, delete the old page's file first, because a page wins over a redirect. If the host has its own redirects
file, use that. VitePress has no redirects, so use the host's, or put the guide at the old address.
