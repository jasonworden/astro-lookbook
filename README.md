# <img src="logo/lockup.svg" alt="lookbooklet" height="48">

Components that draw a style guide page from your site's real components, with each example in your
light theme and your dark theme, or once if your site has one theme. There are two packages, with the same features and the same look, and a command that sets them up.

| Package                                                 | For                       |
| ------------------------------------------------------- | ------------------------- |
| [`astro-lookbooklet`](packages/astro/README.md)         | Astro and Starlight sites |
| [`vitepress-lookbooklet`](packages/vitepress/README.md) | VitePress sites           |

[`lookbooklet`](packages/lookbooklet/README.md) sets up either one. Run it in your site's folder:

```bash
npx lookbooklet init
```

The docs, with a search and live demos, are at [lookbooklet.jasonworden.com](https://lookbooklet.jasonworden.com).

## Let an agent build it

For a site or a theme that's designed but not documented, there are two skills for coding agents:

- **`style-guide`** takes stock of the colors, type and components that your site really uses, checks any old
  design docs against the code, and builds the style guide from that. What's inconsistent or broken goes in
  the guide as a list of known gaps, and your site's own pages stay as they are.
- **`fix-gaps`** checks the site's accessibility, adds what it finds to that list, and fixes the ones you
  choose.

In Claude Code, install both:

```text
/plugin marketplace add jasonworden/lookbooklet
/plugin install lookbooklet@lookbooklet
```

Then, in your site's folder, write the style guide:

```text
/lookbooklet:style-guide
```

And when you want to change what it found:

```text
/lookbooklet:fix-gaps
```

For another agent, copy the folders in [`skills/`](skills) to where it keeps its own.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). MIT license.
