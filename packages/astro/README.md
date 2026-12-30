<img src="https://raw.githubusercontent.com/jasonworden/lookbooklet/main/logo/mark.svg" alt="" width="64" height="64">

# astro-lookbooklet

A style guide page for your Astro site, drawn from your site's real components. You write each example
once, and the kit draws it twice: in your light theme and in your dark theme.

- A sidebar and a search (⌘K or Ctrl+K), both made from the page.
- A control to show the light examples, the dark ones or both.
- One panel for each example, and no control, on a site with one theme.
- Contrast ratios, measured in the browser from your colors, and color values to copy.

See one on [mermaidlint.com](https://mermaidlint.com/style-guide/), a Starlight site, and on
[jasonworden.com](https://jasonworden.com/style-guide/).

The docs, with a search and live demos, are at
[lookbooklet.jasonworden.com](https://lookbooklet.jasonworden.com/docs/astro/).

## Install

The quick way is one command, run in your site's folder. It installs the package and writes the page
below:

```bash
npx lookbooklet init
```

See [what it does](https://github.com/jasonworden/lookbooklet/blob/main/packages/lookbooklet/README.md). Or do it by hand:

```bash
npm install astro-lookbooklet
```

It needs Astro 7, and nothing else. There's no integration to add and no settings file. A
[Starlight](https://starlight.astro.build) site adds [one plugin](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/docs/starlight.md).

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

## The basics

- A `Group` is a set of stories under one banner. Every `Story` goes in a group.
- What you put in a `Story` is its example. When it needs to know its theme, as "Text field" does
  above, write a function.
- A story's `note` slot is the place to say when to use a component, and when not to.
- `plain` draws a story once, with no theme panels. Use it for text, such as writing rules.
- `widths` adds Desktop and Mobile buttons, for an example that changes shape with its width.
- By default your themes are `data-theme="light"` and `data-theme="dark"`. If your site uses classes,
  see [Themes](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/docs/themes.md).
- If your site has only one theme, set `theme="light"` or `theme="dark"` on the `StyleGuide`. See
  [A site with one theme](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/docs/themes.md#a-site-with-one-theme).

## Docs

| Guide                                                                                                               | What's in it                                                                                   |
| ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [Components](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/docs/components.md)                | Every component, prop and slot. Examples, the sidebar, the search, `Palette` and `ColorTable`. |
| [Themes](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/docs/themes.md)                        | How the kit turns on one theme for part of a page, and what your CSS needs for it.             |
| [On a Starlight site](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/docs/starlight.md)        | The plugin and `StarlightHead`.                                                                |
| [Colors, fonts and CSS](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/docs/styling.md)        | The `--sg-*` tokens, and how your CSS and the kit's meet.                                      |
| [Known limits](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/docs/limits.md)                  | What doesn't work, what isn't tested yet, and browser support.                                 |
| [Moving from astro-lookbook](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/docs/migrating.md) | For sites on the package's name before 0.4.0.                                                  |

Two demo sites sell sunscreen to vampires, who care more than most about light and dark.
[`examples/basic/`](https://github.com/jasonworden/lookbooklet/tree/main/examples/basic) is a small shop that uses all of the kit, and
[`examples/starlight/`](https://github.com/jasonworden/lookbooklet/tree/main/examples/starlight) is its manual, on Starlight.
[`examples/one-theme/`](https://github.com/jasonworden/lookbooklet/tree/main/examples/one-theme) is for a star party, and is only dark.

## Tell your agents

A style guide helps people and agents keep to the current design.
Paste this into your project's `AGENTS.md`. If your files or addresses differ, change the two paths.

```md
## UI

- Style guide source: `src/pages/style-guide.astro`
- Style guide page: `/style-guide/`

Before you add UI, check the style guide, and reuse what's there. When you add or change a component,
update the style guide in the same change.
```

## Contributing

See [CONTRIBUTING.md](https://github.com/jasonworden/lookbooklet/blob/main/CONTRIBUTING.md). MIT license. The icons' licenses are in
[THIRD-PARTY-LICENSES](THIRD-PARTY-LICENSES).
